import { useCallback, useEffect, useState } from "react";
import {
  Avatar,
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  Input,
  NumberInput,
  NumberInputField,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  useToast,
} from "@chakra-ui/react";
import { useApp } from "../context/AppProvider";
import { api, errorMessage } from "../lib/api";
import { date } from "../lib/format";

const STAGE_LABELS = { planning: "Planning", printing: "Printing", finishing: "Finishing", complete: "Complete" };

function Stars({ value, onChange, size = "md" }) {
  return (
    <HStack spacing={0.5} role={onChange ? "radiogroup" : undefined} aria-label={onChange ? "Rating" : `${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <Box
            as="button"
            type="button"
            key={n}
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => onChange(n)}
            fontSize="2xl"
            lineHeight="1"
            color={n <= value ? "brand.500" : "ink.200"}
            sx={{ WebkitTextStroke: "1px black" }}
          >
            ★
          </Box>
        ) : (
          <Text as="span" key={n} fontSize={size} color={n <= value ? "brand.500" : "ink.200"} sx={{ WebkitTextStroke: "0.5px black" }} aria-hidden="true">
            ★
          </Text>
        )
      )}
    </HStack>
  );
}

function ReportForm({ designId, mine, onSaved }) {
  const toast = useToast();
  const { user } = useApp();
  const [form, setForm] = useState({
    rating: mine?.rating || 0,
    stage: mine?.stage || "planning",
    location: mine?.location ?? user?.location ?? "",
    printHours: mine?.printHours ?? "",
    notes: mine?.notes || "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.rating) {
      toast({ title: "Pick a star rating", status: "warning", position: "top" });
      return;
    }
    setBusy(true);
    try {
      await api.post(`/api/designs/${designId}/reports`, form);
      toast({ title: mine ? "Report updated" : "Thanks for reporting your build", status: "success", position: "top" });
      onSaved();
    } catch (err) {
      toast({ title: "Couldn't save your report", description: errorMessage(err), status: "error", position: "top" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box as="form" onSubmit={submit} bg="brand.50" borderRadius="md" p={4} mb={5} borderWidth="1px" borderColor="brand.200">
      <Text fontWeight="800" mb={3}>{mine ? "Update your build report" : "You bought this design. How is your build going?"}</Text>
      <Stack spacing={3}>
        <Stars value={form.rating} onChange={set("rating")} />
        <SimpleGrid columns={{ base: 1, sm: 3 }} spacing={3}>
          <FormControl>
            <FormLabel fontSize="sm">Stage</FormLabel>
            <Select bg="white" value={form.stage} onChange={(e) => set("stage")(e.target.value)}>
              {Object.entries(STAGE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Build site</FormLabel>
            <Input bg="white" value={form.location} maxLength={80} placeholder="City, ST" onChange={(e) => set("location")(e.target.value)} />
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Print hours so far</FormLabel>
            <NumberInput min={0} max={2000} value={form.printHours} onChange={(v) => set("printHours")(v)}>
              <NumberInputField bg="white" />
            </NumberInput>
          </FormControl>
        </SimpleGrid>
        <FormControl>
          <FormLabel fontSize="sm">Notes for other builders</FormLabel>
          <Textarea bg="white" value={form.notes} maxLength={2000} rows={3} onChange={(e) => set("notes")(e.target.value)} placeholder="What went well, what you'd change, any surprises on site." />
        </FormControl>
        <Button type="submit" variant="dark" alignSelf="start" isLoading={busy}>
          {mine ? "Update report" : "Post report"}
        </Button>
      </Stack>
    </Box>
  );
}

// Builders' reports on a design: building updates and history
export default function BuildReports({ designId }) {
  const { user } = useApp();
  const [data, setData] = useState(null);

  const load = useCallback(
    () =>
      api
        .get(`/api/designs/${designId}/reports`)
        .then(({ data: d }) => setData(d))
        .catch(() => setData({ reports: [], canReport: false })),
    [designId]
  );
  useEffect(() => {
    load();
  }, [load, user]);

  if (!data) return null;
  const reports = data.reports || [];
  const mine = user && reports.find((r) => r.author && r.author._id === user._id);
  const avg = reports.length ? reports.reduce((t, r) => t + r.rating, 0) / reports.length : 0;

  return (
    <Box bg="white" p={{ base: 5, md: 6 }} borderRadius="lg" borderWidth="1px" borderColor="ink.100">
      <Flex align="center" justify="space-between" mb={4} gap={3} wrap="wrap">
        <Heading as="h2" fontSize="xl" textTransform="uppercase">Build reports</Heading>
        {reports.length > 0 && (
          <HStack>
            <Stars value={Math.round(avg)} />
            <Text fontSize="sm" color="ink.600">{avg.toFixed(1)} from {reports.length} {reports.length === 1 ? "builder" : "builders"}</Text>
          </HStack>
        )}
      </Flex>
      {data.canReport && <ReportForm key={mine ? mine.updatedAt : "new"} designId={designId} mine={mine} onSaved={load} />}
      {reports.length === 0 ? (
        <Text color="ink.500" fontSize="sm">No builds reported yet. Buyers can share how their build went here.</Text>
      ) : (
        <Stack spacing={5}>
          {reports.map((r) => (
            <Box key={r._id}>
              <Flex gap={3} align="start">
                <Avatar size="sm" name={r.author?.name} src={r.author?.pic} bg="black" color="brand.500" />
                <Box flex="1" minW={0}>
                  <Flex gap={2} align="center" wrap="wrap">
                    <Text fontWeight="700">{r.author?.company || r.author?.name || "A builder"}</Text>
                    <Badge bg={r.stage === "complete" ? "green.100" : "brand.100"}>{STAGE_LABELS[r.stage]}</Badge>
                    <Stars value={r.rating} size="sm" />
                  </Flex>
                  <Text fontSize="xs" color="ink.500">
                    {[r.location, r.printHours ? `${r.printHours} print hours` : null, `updated ${date(r.updatedAt)}`].filter(Boolean).join(" · ")}
                  </Text>
                  {r.notes && <Text mt={1} fontSize="sm" color="ink.700" whiteSpace="pre-wrap">{r.notes}</Text>}
                </Box>
              </Flex>
            </Box>
          ))}
        </Stack>
      )}
    </Box>
  );
}
