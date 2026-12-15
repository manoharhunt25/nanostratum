import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AlertIcon,
  Avatar,
  Box,
  Button,
  Checkbox,
  Divider,
  Flex,
  FormControl,
  FormLabel,
  Grid,
  Heading,
  HStack,
  NumberInput,
  NumberInputField,
  Radio,
  RadioGroup,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Tbody,
  Td,
  Text,
  Tfoot,
  Th,
  Thead,
  Tr,
} from "@chakra-ui/react";
import { Link as RouterLink, useParams } from "react-router-dom";
import MessageButton from "../components/MessageButton";
import { EmptyState } from "../components/PageHeader";
import ViewerLoading from "../components/ViewerLoading";
import { useApp } from "../context/AppProvider";
import { api, errorMessage } from "../lib/api";
import { money, number, ROLE_LABELS } from "../lib/format";

const ModelViewer = lazy(() => import("../components/ModelViewer"));

const qty = (l) => `${number(l.qty)} ${l.unit}`;

function Stat({ label, value, hint }) {
  return (
    <Box bg="ink.50" borderRadius="md" p={3}>
      <Text fontSize="xs" color="ink.500" textTransform="uppercase" letterSpacing="0.08em" fontWeight="700">{label}</Text>
      <Text fontWeight="800" fontSize="lg">{value}</Text>
      {hint && <Text fontSize="xs" color="ink.500">{hint}</Text>}
    </Box>
  );
}

// Plain-text copy of the plan, for downloading or sending to a builder
const planText = (design, plan, mixLabel, url) =>
  [
    `BUILD PLAN: ${design.title}`,
    `Design: ${url}`,
    plan.siteName ? `Build site: ${plan.siteName}` : null,
    `Concrete mix: ${mixLabel}`,
    "",
    ...plan.lines.map((l) => `- ${l.item}: ${qty(l)} x ${money(l.unitCost)} = ${money(l.total)}`),
    "",
    `Estimated total: ${money(plan.total)}${plan.costPerSqFt ? ` (${money(Math.round(plan.costPerSqFt))} per sq ft)` : ""}`,
    `Concrete: ${plan.concreteCubicYards} yd³ · Printing: ${plan.printHours} h over about ${plan.printDays} working days · Embodied CO2 in concrete: about ${plan.co2Tonnes} t`,
    "",
    "Estimate from the Nanostratum build planner. Demo rates, not a quote.",
  ]
    .filter((l) => l !== null)
    .join("\n");

export default function BuildPlanner() {
  const { id } = useParams();
  const { user, ownedIds, addToCart, cart } = useApp();
  const [design, setDesign] = useState(null);
  const [options, setOptions] = useState(null);
  const [sel, setSel] = useState(null);
  const [state, setState] = useState("");
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState(null);
  const [planError, setPlanError] = useState(null);
  const seq = useRef(0);

  useEffect(() => {
    setDesign(null);
    setOptions(null);
    setError(null);
    Promise.all([api.get(`/api/designs/${id}`), api.get(`/api/designs/${id}/plan`)])
      .then(([d, o]) => {
        setDesign(d.data);
        setOptions(o.data);
        setSel(o.data.defaults);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  // Guess the build site from the user's profile ("Peoria, IL" -> IL)
  useEffect(() => {
    if (!options || state) return;
    const m = /,\s*([A-Za-z]{2})\b/.exec((user && user.location) || "");
    if (m && options.states.some((s) => s.code === m[1].toUpperCase())) setState(m[1].toUpperCase());
  }, [options, user, state]);

  // Re-price whenever a choice changes; only the latest answer is kept
  useEffect(() => {
    if (!sel) return undefined;
    const n = ++seq.current;
    const t = setTimeout(() => {
      api
        .post(`/api/designs/${id}/plan`, { ...sel, state })
        .then(({ data }) => {
          if (n === seq.current) {
            setPlan(data);
            setPlanError(null);
          }
        })
        .catch((e) => n === seq.current && setPlanError(errorMessage(e)));
    }, 200);
    return () => clearTimeout(t);
  }, [id, sel, state]);

  const groups = useMemo(() => {
    if (!plan) return [];
    const g = new Map();
    plan.lines.forEach((l) => g.set(l.group, [...(g.get(l.group) || []), l]));
    return [...g.entries()];
  }, [plan]);

  if (error)
    return (
      <Box maxW="800px" mx="auto" px={4} py={16}>
        <EmptyState title="Can't plan this design">
          <Text mb={4}>{error}</Text>
          <Button as={RouterLink} to="/designs" variant="dark">Back to designs</Button>
        </EmptyState>
      </Box>
    );

  if (!design || !options || !sel)
    return (
      <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={8}>
        <Skeleton h="40px" w="60%" mb={6} />
        <Skeleton h="420px" borderRadius="lg" />
      </Box>
    );

  const set = (k) => (v) => setSel((s) => ({ ...s, [k]: v }));
  const toggleAddOn = (key) => setSel((s) => ({ ...s, addOns: s.addOns.includes(key) ? s.addOns.filter((k) => k !== key) : [...s.addOns, key] }));
  const isBuilding = design.category !== "infrastructure";
  const mix = options.mixes.find((m) => m.key === sel.mix) || options.mixes[0];
  const owned = design.purchased || ownedIds.includes(design._id);
  const inCart = cart.some((i) => i._id === design._id);
  const url = typeof window !== "undefined" ? `${window.location.origin}/designs/${design._id}` : "";
  const text = plan ? planText(design, plan, mix.label, url) : "";

  const download = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${design.title.replace(/[^\w-]+/g, "-").toLowerCase()}-build-plan.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={8}>
      <Text fontSize="sm" color="ink.500" mb={2} className="no-print">
        <RouterLink to="/designs">Designs</RouterLink> / <RouterLink to={`/designs/${design._id}`}>{design.title}</RouterLink> / Build plan
      </Text>
      <Heading as="h1" fontSize={{ base: "2xl", md: "4xl" }} textTransform="uppercase">
        Plan a build
      </Heading>
      <Text color="ink.600" mb={6}>
        {design.title}: choose a site, a concrete mix and extras to see the cost, materials and printing time, and who can build it near you.
      </Text>

      <Grid templateColumns={{ base: "1fr", lg: "3fr 2fr" }} gap={{ base: 6, lg: 8 }} alignItems="start">
        <Stack spacing={6}>
          <Box className="no-print">
            <Suspense fallback={<ViewerLoading h="360px" />}>
              <ModelViewer design={design} addOns={sel.addOns} windows={sel.windows} doors={sel.doors} height="360px" />
            </Suspense>
          </Box>

          <Box bg="white" p={{ base: 5, md: 6 }} borderRadius="lg" borderWidth="1px" borderColor="ink.100" className="no-print">
            <Stack spacing={6}>
              <FormControl>
                <FormLabel fontWeight="800" textTransform="uppercase" fontSize="sm">Build site</FormLabel>
                <Select value={state} onChange={(e) => setState(e.target.value)} placeholder="Choose a state" maxW="320px">
                  {options.states.map((s) => (
                    <option key={s.code} value={s.code}>{s.name}</option>
                  ))}
                </Select>
                <Text fontSize="xs" color="ink.500" mt={1}>Used to find contractors, suppliers and dealers near you.</Text>
              </FormControl>

              <FormControl as="fieldset">
                <FormLabel as="legend" fontWeight="800" textTransform="uppercase" fontSize="sm">Concrete mix</FormLabel>
                <RadioGroup value={sel.mix} onChange={set("mix")}>
                  <Stack spacing={3}>
                    {options.mixes.map((m) => (
                      <Radio key={m.key} value={m.key} colorScheme="brand" alignItems="start">
                        <Text fontWeight="700" lineHeight="short">{m.label} · {money(m.cost)}/yd³</Text>
                        <Text fontSize="sm" color="ink.500">{m.note} About {m.co2} kg CO2e per yd³.</Text>
                      </Radio>
                    ))}
                  </Stack>
                </RadioGroup>
              </FormControl>

              {options.addOns.length > 0 && (
                <FormControl as="fieldset">
                  <FormLabel as="legend" fontWeight="800" textTransform="uppercase" fontSize="sm">Add-ons</FormLabel>
                  <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                    {options.addOns.map((a) => (
                      <Checkbox key={a.key} isChecked={sel.addOns.includes(a.key)} onChange={() => toggleAddOn(a.key)} colorScheme="brand">
                        <Text as="span" fontWeight="600">{a.label}</Text> <Text as="span" color="ink.500" fontSize="sm">+{money(a.cost)}</Text>
                      </Checkbox>
                    ))}
                  </SimpleGrid>
                </FormControl>
              )}

              {isBuilding && (
                <SimpleGrid columns={2} spacing={4} maxW="360px">
                  <FormControl>
                    <FormLabel fontWeight="800" textTransform="uppercase" fontSize="sm">Windows</FormLabel>
                    <NumberInput min={0} max={60} value={sel.windows} onChange={(_, n) => set("windows")(Number.isFinite(n) ? n : 0)}>
                      <NumberInputField />
                    </NumberInput>
                  </FormControl>
                  <FormControl>
                    <FormLabel fontWeight="800" textTransform="uppercase" fontSize="sm">Exterior doors</FormLabel>
                    <NumberInput min={0} max={12} value={sel.doors} onChange={(_, n) => set("doors")(Number.isFinite(n) ? n : 0)}>
                      <NumberInputField />
                    </NumberInput>
                  </FormControl>
                </SimpleGrid>
              )}
            </Stack>
          </Box>
        </Stack>

        {/* The plan */}
        <Stack spacing={5} position={{ lg: "sticky" }} top={{ lg: "88px" }}>
          {planError && (
            <Alert status="error" borderRadius="md"><AlertIcon />{planError}</Alert>
          )}
          <Box bg="white" p={{ base: 5, md: 6 }} borderRadius="lg" borderWidth="1px" borderColor="ink.100" borderTop="6px solid" borderTopColor="brand.500">
            <Heading as="h2" fontSize="md" textTransform="uppercase">Estimated build cost</Heading>
            {!plan ? (
              <Skeleton h="200px" mt={4} />
            ) : (
              <>
                <Text fontSize="4xl" fontWeight="800" mt={1}>{money(Math.round(plan.total))}</Text>
                {plan.costPerSqFt && <Text color="ink.600" fontSize="sm">{money(Math.round(plan.costPerSqFt))} per sq ft, including the design licence</Text>}
                <SimpleGrid columns={2} spacing={3} mt={4}>
                  <Stat label="Concrete" value={`${plan.concreteCubicYards} yd³`} hint={mix.label} />
                  <Stat label="Printing" value={`${plan.printHours} h`} hint={`about ${plan.printDays} working ${plan.printDays === 1 ? "day" : "days"}`} />
                  <Stat label="CO2 in concrete" value={`${plan.co2Tonnes} t`} hint="embodied, estimated" />
                  <Stat label="Build site" value={plan.siteName || "—"} />
                </SimpleGrid>

                <Table size="sm" mt={5}>
                  <Thead>
                    <Tr><Th pl={0}>Item</Th><Th isNumeric>Qty</Th><Th isNumeric pr={0}>Cost</Th></Tr>
                  </Thead>
                  <Tbody>
                    {groups.map(([group, lines]) => [
                      <Tr key={group}><Td pl={0} colSpan={3} fontWeight="800" fontSize="xs" textTransform="uppercase" color="ink.500" pt={4}>{group}</Td></Tr>,
                      ...lines.map((l) => (
                        <Tr key={l.item}>
                          <Td pl={0}>{l.item}</Td>
                          <Td isNumeric whiteSpace="nowrap">{qty(l)}</Td>
                          <Td isNumeric pr={0}>{money(Math.round(l.total))}</Td>
                        </Tr>
                      )),
                    ])}
                  </Tbody>
                  <Tfoot>
                    <Tr><Th pl={0}>Total</Th><Th /><Th isNumeric pr={0} fontSize="sm" color="black">{money(Math.round(plan.total))}</Th></Tr>
                  </Tfoot>
                </Table>
                <Text fontSize="xs" color="ink.500" mt={3}>
                  Demo rates: printer {money(options.rates.machine)}/h, crew {money(options.rates.crew)}/h, slab, roof and finishing {money(options.rates.finishing)}/sq ft. Not a quote; ask a contractor for real pricing.
                </Text>

                <HStack spacing={3} mt={5} flexWrap="wrap" className="no-print">
                  <Button variant="dark" onClick={download}>Download plan</Button>
                  <Button variant="outline" onClick={() => window.print()}>Print or save PDF</Button>
                </HStack>
              </>
            )}
          </Box>

          {!owned && !design.isOwner && (
            <Box bg="black" color="white" p={5} borderRadius="lg" className="no-print">
              <Text fontWeight="800">Ready to build?</Text>
              <Text fontSize="sm" color="ink.300" mb={3}>Buy the design licence ({money(design.price)}) to download the G-code and plans.</Text>
              {inCart ? (
                <Button as={RouterLink} to="/cart" variant="brand">In your cart: check out</Button>
              ) : (
                <Button variant="brand" onClick={() => addToCart(design)}>Add design to cart</Button>
              )}
            </Box>
          )}

          {plan && (
            <Box bg="white" p={5} borderRadius="lg" borderWidth="1px" borderColor="ink.100">
              <Heading as="h2" fontSize="md" textTransform="uppercase" mb={1}>
                {plan.siteName ? `Builders for a site in ${plan.siteName}` : "Builders and suppliers"}
              </Heading>
              <Text fontSize="xs" color="ink.500" mb={4}>
                {plan.siteName ? "Closest first, by distance between state centres." : "Choose a build site to sort by distance."}
              </Text>
              <Stack spacing={4} divider={<Divider />}>
                {Object.entries(plan.providers).map(([role, list]) => (
                  <Box key={role}>
                    <Text fontWeight="800" fontSize="sm" mb={2}>{ROLE_LABELS[role]}s</Text>
                    {list.length === 0 ? (
                      <Text fontSize="sm" color="ink.500">None listed yet.</Text>
                    ) : (
                      <Stack spacing={3}>
                        {list.map((p) => (
                          <Flex key={p._id} gap={3} align="center">
                            <Avatar size="sm" name={p.company || p.name} src={p.pic} bg="black" color="brand.500" />
                            <Box flex="1" minW={0}>
                              <Text fontWeight="700" fontSize="sm" noOfLines={1}>{p.company || p.name}</Text>
                              <Text fontSize="xs" color="ink.500" noOfLines={1}>
                                {p.location || "Location not given"}
                                {p.miles === 0 ? ` · in ${plan.siteName}` : p.miles != null ? ` · about ${number(p.miles)} mi` : ""}
                              </Text>
                            </Box>
                            <MessageButton
                                recipient={p}
                                design={design}
                                size="xs"
                                variant="outline"
                                className="no-print"
                                defaultText={`Hi ${p.name ? p.name.split(" ")[0] : ""}, could you quote this build?\n\n${text}`}
                              >
                                Send plan
                              </MessageButton>
                          </Flex>
                        ))}
                      </Stack>
                    )}
                  </Box>
                ))}
              </Stack>
            </Box>
          )}
        </Stack>
      </Grid>
    </Box>
  );
}
