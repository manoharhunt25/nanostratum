import { useEffect, useMemo, useState } from "react";
import {
  AspectRatio,
  Box,
  Button,
  CloseButton,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Grid,
  Heading,
  HStack,
  Image,
  Input,
  InputGroup,
  InputLeftAddon,
  Radio,
  RadioGroup,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Textarea,
  useToast,
} from "@chakra-ui/react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import { assetUrl } from "../config";
import { api, errorMessage } from "../lib/api";
import { CATEGORY_LABELS, fileSize } from "../lib/format";
import { PLAN_OPTIONS, ROOF_OPTIONS, roofFits } from "../lib/buildingForms";

const SPEC_FIELDS = [
  ["areaSqFt", "Area (sq ft)"],
  ["bedrooms", "Bedrooms"],
  ["bathrooms", "Bathrooms"],
  ["stories", "Stories"],
  ["printTimeHours", "Print time (hours)"],
  ["concreteCubicYards", "Concrete (cubic yards)"],
];

const EMPTY = {
  title: "",
  summary: "",
  description: "",
  category: "residential",
  plan: "auto",
  roof: "auto",
  price: "",
  tags: "",
  customizable: "",
  status: "published",
  specs: { areaSqFt: "", bedrooms: "", bathrooms: "", stories: "1", printTimeHours: "", concreteCubicYards: "" },
};

const guessKind = (name) => (/\.(gcode|nc)$/i.test(name) ? "gcode" : /\.(stl|obj|ifc)$/i.test(name) ? "model" : "blueprint");

function Section({ title, children }) {
  return (
    <Box bg="white" p={{ base: 5, md: 6 }} borderRadius="lg" borderWidth="1px" borderColor="ink.100">
      <Heading as="h2" fontSize="lg" textTransform="uppercase" mb={4}>
        {title}
      </Heading>
      {children}
    </Box>
  );
}

export default function DesignForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [existingImages, setExistingImages] = useState([]);
  const [existingFiles, setExistingFiles] = useState([]);
  const [removeImages, setRemoveImages] = useState([]);
  const [removeFiles, setRemoveFiles] = useState([]);
  const [newImages, setNewImages] = useState([]);
  const [newFiles, setNewFiles] = useState([]); // [{ file, kind }]

  useEffect(() => {
    if (!editing) return;
    api
      .get(`/api/designs/${id}`)
      .then(({ data }) => {
        if (!data.isOwner) throw new Error("You can only edit your own designs");
        setForm({
          title: data.title,
          summary: data.summary || "",
          description: data.description || "",
          category: data.category,
          plan: (data.form && data.form.plan) || "auto",
          roof: (data.form && data.form.roof) || "auto",
          price: String(data.price),
          tags: (data.tags || []).join(", "),
          customizable: (data.customizable || []).join(", "),
          status: data.status,
          specs: Object.fromEntries(SPEC_FIELDS.map(([k]) => [k, String((data.specs && data.specs[k]) ?? "")])),
        });
        setExistingImages(data.images || []);
        setExistingFiles(data.files || []);
      })
      .catch((e) => {
        toast({ title: "Couldn't load the design", description: errorMessage(e), status: "error", position: "top" });
        navigate("/dashboard");
      })
      .finally(() => setLoading(false));
  }, [editing, id, navigate, toast]);

  const previews = useMemo(() => newImages.map((f) => ({ f, url: URL.createObjectURL(f) })), [newImages]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setSpec = (key) => (e) => setForm((f) => ({ ...f, specs: { ...f.specs, [key]: e.target.value } }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = new FormData();
      for (const k of ["title", "summary", "description", "category", "price", "status", "plan", "roof"]) body.append(k, form[k]);
      for (const [k] of SPEC_FIELDS) if (form.specs[k] !== "") body.append(k, form.specs[k]);
      const toList = (s) => JSON.stringify(s.split(",").map((x) => x.trim()).filter(Boolean));
      body.append("tags", toList(form.tags));
      body.append("customizable", toList(form.customizable));
      newImages.forEach((f) => body.append("images", f));
      newFiles.forEach(({ file }) => body.append("files", file));
      body.append("fileKinds", JSON.stringify(newFiles.map((f) => f.kind)));
      if (editing) {
        body.append("removeImages", JSON.stringify(removeImages));
        body.append("removeFiles", JSON.stringify(removeFiles));
      }
      const { data } = editing ? await api.put(`/api/designs/${id}`, body) : await api.post("/api/designs", body);
      toast({ title: editing ? "Design saved" : "Design created", status: "success", position: "top" });
      navigate(`/designs/${data._id}`);
    } catch (error) {
      toast({ title: "Couldn't save the design", description: errorMessage(error), status: "error", position: "top", duration: 8000 });
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <Box maxW="900px" mx="auto" px={4} py={10}>
        <Skeleton h="600px" borderRadius="lg" />
      </Box>
    );

  const shownImages = existingImages.filter((i) => !removeImages.includes(i));
  const shownFiles = existingFiles.filter((f) => !removeFiles.includes(f._id));

  return (
    <>
      <PageHeader eyebrow="Architect dashboard" title={editing ? "Edit design" : "New design"} />
      <Box as="form" onSubmit={submit} maxW="900px" mx="auto" px={{ base: 4, md: 5 }} py={8}>
        <Stack spacing={6}>
          <Section title="Basics">
            <Stack spacing={4}>
              <FormControl isRequired>
                <FormLabel>Title</FormLabel>
                <Input value={form.title} onChange={set("title")} maxLength={120} placeholder="e.g. Horizon 2BR Printed Home" />
              </FormControl>
              <FormControl>
                <FormLabel>One-line summary</FormLabel>
                <Input value={form.summary} onChange={set("summary")} maxLength={240} />
              </FormControl>
              <FormControl>
                <FormLabel>Description</FormLabel>
                <Textarea value={form.description} onChange={set("description")} rows={6} maxLength={5000} />
              </FormControl>
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                <FormControl isRequired>
                  <FormLabel>Type</FormLabel>
                  <Select value={form.category} onChange={set("category")}>
                    {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </Select>
                </FormControl>
                <FormControl isRequired>
                  <FormLabel>Price</FormLabel>
                  <InputGroup>
                    <InputLeftAddon>$</InputLeftAddon>
                    <Input type="number" min={0} step="0.01" value={form.price} onChange={set("price")} />
                  </InputGroup>
                  <FormHelperText>You receive a 70% royalty on each sale.</FormHelperText>
                </FormControl>
              </SimpleGrid>
            </Stack>
          </Section>

          <Section title="Specifications">
            {form.category !== "infrastructure" && (
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
                <FormControl>
                  <FormLabel fontSize="sm">Plan shape (3D model)</FormLabel>
                  <Select value={form.plan} onChange={set("plan")}>
                    {PLAN_OPTIONS.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </Select>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm">Roof (3D model)</FormLabel>
                  <Select value={form.roof} onChange={set("roof")}>
                    {ROOF_OPTIONS.map(([v, l]) => (
                      <option key={v} value={v} disabled={v !== "auto" && form.plan !== "auto" && !roofFits(form.plan, v)}>
                        {l}
                      </option>
                    ))}
                  </Select>
                  <FormHelperText>Automatic picks a shape and roof from the type and size.</FormHelperText>
                </FormControl>
              </SimpleGrid>
            )}
            <SimpleGrid columns={{ base: 1, sm: 2, md: 3 }} spacing={4}>
              {SPEC_FIELDS.map(([k, label]) => (
                <FormControl key={k}>
                  <FormLabel fontSize="sm">{label}</FormLabel>
                  <Input type="number" min={k === "stories" ? 1 : 0} step="any" value={form.specs[k]} onChange={setSpec(k)} />
                </FormControl>
              ))}
            </SimpleGrid>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mt={4}>
              <FormControl>
                <FormLabel fontSize="sm">What buyers can customise</FormLabel>
                <Input value={form.customizable} onChange={set("customizable")} placeholder="Window placement, Kitchen layout" />
                <FormHelperText>Separate with commas.</FormHelperText>
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm">Tags</FormLabel>
                <Input value={form.tags} onChange={set("tags")} placeholder="family, single story" />
                <FormHelperText>Separate with commas.</FormHelperText>
              </FormControl>
            </SimpleGrid>
          </Section>

          <Section title="Images">
            <Grid templateColumns="repeat(auto-fill, minmax(150px, 1fr))" gap={3} mb={4}>
              {shownImages.map((img) => (
                <Box key={img} position="relative">
                  <AspectRatio ratio={16 / 10} borderRadius="md" overflow="hidden">
                    <Image src={assetUrl(img)} alt="" objectFit="cover" />
                  </AspectRatio>
                  <CloseButton size="sm" position="absolute" top={1} right={1} bg="white" aria-label="Remove image" onClick={() => setRemoveImages((r) => [...r, img])} />
                </Box>
              ))}
              {previews.map(({ f, url }) => (
                <Box key={url} position="relative">
                  <AspectRatio ratio={16 / 10} borderRadius="md" overflow="hidden" outline="3px solid" outlineColor="brand.500">
                    <Image src={url} alt="" objectFit="cover" />
                  </AspectRatio>
                  <CloseButton size="sm" position="absolute" top={1} right={1} bg="white" aria-label="Remove new image" onClick={() => setNewImages((n) => n.filter((x) => x !== f))} />
                </Box>
              ))}
            </Grid>
            <FormControl>
              <FormLabel fontSize="sm">Add images</FormLabel>
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                p={1}
                onChange={(e) => {
                  // Copy the list first: clearing the input empties e.target.files
                  const picked = Array.from(e.target.files);
                  setNewImages((n) => [...n, ...picked].slice(0, 8));
                  e.target.value = "";
                }}
              />
              <FormHelperText>JPG, PNG or WebP. The first image is the cover.</FormHelperText>
            </FormControl>
          </Section>

          <Section title="Files buyers receive">
            <Stack spacing={2} mb={4}>
              {shownFiles.map((f) => (
                <Flex key={f._id} justify="space-between" align="center" bg="ink.50" p={2} borderRadius="md">
                  <Text fontSize="sm"><b>{f.name}</b> · {f.kind} · {fileSize(f.size)}</Text>
                  <CloseButton size="sm" aria-label={`Remove ${f.name}`} onClick={() => setRemoveFiles((r) => [...r, f._id])} />
                </Flex>
              ))}
              {newFiles.map((nf, i) => (
                <Flex key={`${nf.file.name}-${i}`} justify="space-between" align="center" bg="brand.50" p={2} borderRadius="md" gap={3} direction={{ base: "column", sm: "row" }}>
                  <Text fontSize="sm"><b>{nf.file.name}</b> · {fileSize(nf.file.size)}</Text>
                  <HStack>
                    <RadioGroup
                      value={nf.kind}
                      onChange={(kind) => setNewFiles((all) => all.map((x, j) => (j === i ? { ...x, kind } : x)))}
                    >
                      <HStack spacing={3} fontSize="sm">
                        <Radio value="gcode" size="sm">G-code</Radio>
                        <Radio value="blueprint" size="sm">Blueprint</Radio>
                        <Radio value="model" size="sm">3D model</Radio>
                      </HStack>
                    </RadioGroup>
                    <CloseButton size="sm" aria-label={`Remove ${nf.file.name}`} onClick={() => setNewFiles((all) => all.filter((_, j) => j !== i))} />
                  </HStack>
                </Flex>
              ))}
            </Stack>
            <FormControl>
              <FormLabel fontSize="sm">Add files</FormLabel>
              <Input
                type="file"
                multiple
                accept=".gcode,.nc,.txt,.pdf,.dwg,.dxf,.stl,.obj,.ifc,.zip"
                p={1}
                onChange={(e) => {
                  const added = Array.from(e.target.files).map((file) => ({ file, kind: guessKind(file.name) }));
                  setNewFiles((n) => [...n, ...added].slice(0, 8));
                  e.target.value = "";
                }}
              />
              <FormHelperText>G-code, PDF, DWG, DXF, STL, OBJ, IFC or ZIP, up to 25 MB each. Only buyers can download them.</FormHelperText>
            </FormControl>
          </Section>

          <Section title="Visibility">
            <RadioGroup value={form.status} onChange={(status) => setForm((f) => ({ ...f, status }))}>
              <Stack>
                <Radio value="published">Published: listed in the design library</Radio>
                <Radio value="draft">Draft: only you can see it</Radio>
              </Stack>
            </RadioGroup>
          </Section>

          <Flex justify="flex-end" gap={3}>
            <Button variant="ghost" onClick={() => navigate("/dashboard")}>
              Cancel
            </Button>
            <Button type="submit" variant="brand" size="lg" isLoading={saving}>
              {editing ? "Save changes" : "Create design"}
            </Button>
          </Flex>
        </Stack>
      </Box>
    </>
  );
}
