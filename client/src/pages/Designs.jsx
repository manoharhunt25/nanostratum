import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Grid,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  NumberInput,
  NumberInputField,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { SearchIcon } from "@chakra-ui/icons";
import { useSearchParams } from "react-router-dom";
import DesignCard from "../components/DesignCard";
import PageHeader, { EmptyState } from "../components/PageHeader";
import { useApp } from "../context/AppProvider";
import { api } from "../lib/api";
import { CATEGORY_LABELS } from "../lib/format";

// "architect" has no control of its own: it's set by links from a design page
const FILTER_KEYS = ["search", "category", "minPrice", "maxPrice", "bedrooms", "architect", "sort"];

export default function Designs() {
  const { ownedIds } = useApp();
  const [params, setParams] = useSearchParams();
  const [designs, setDesigns] = useState(null);
  const [search, setSearch] = useState(params.get("search") || "");

  const query = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || ""]));
  const queryKey = params.toString();

  useEffect(() => {
    setDesigns(null);
    const clean = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== ""));
    api
      .get("/api/designs", { params: { ...clean, limit: 60 } })
      .then(({ data }) => setDesigns(data))
      .catch(() => setDesigns([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value === "" || value === undefined) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const clearAll = () => {
    setSearch("");
    setParams(new URLSearchParams(), { replace: true });
  };

  const activeCount = FILTER_KEYS.filter((k) => k !== "sort" && params.get(k)).length;

  return (
    <>
      <PageHeader
        eyebrow="Design library"
        title="Printable designs"
        subtitle="Homes, shelters, commercial buildings and site structures, ready for concrete 3D printing."
      />
      <Grid maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={8} templateColumns={{ base: "1fr", lg: "260px 1fr" }} gap={8}>
        {/* Filters */}
        <Box as="aside" aria-label="Filters">
          <Stack spacing={5} bg="white" p={5} borderRadius="lg" borderWidth="1px" borderColor="ink.100" position={{ lg: "sticky" }} top={{ lg: "88px" }}>
            <Box
              as="form"
              onSubmit={(e) => {
                e.preventDefault();
                setFilter("search", search.trim());
              }}
            >
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="700">Search</FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="ink.400" />
                  </InputLeftElement>
                  <Input placeholder="Title or tag" value={search} onChange={(e) => setSearch(e.target.value)} onBlur={() => setFilter("search", search.trim())} />
                </InputGroup>
              </FormControl>
            </Box>
            <FormControl>
              <FormLabel fontSize="sm" fontWeight="700">Type</FormLabel>
              <Select value={query.category} onChange={(e) => setFilter("category", e.target.value)}>
                <option value="">All types</option>
                {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel fontSize="sm" fontWeight="700">Price (USD)</FormLabel>
              <HStack>
                <NumberInput min={0} value={query.minPrice} onChange={(v) => setFilter("minPrice", v)}>
                  <NumberInputField placeholder="Min" aria-label="Minimum price" />
                </NumberInput>
                <Text color="ink.400">–</Text>
                <NumberInput min={0} value={query.maxPrice} onChange={(v) => setFilter("maxPrice", v)}>
                  <NumberInputField placeholder="Max" aria-label="Maximum price" />
                </NumberInput>
              </HStack>
            </FormControl>
            <FormControl>
              <FormLabel fontSize="sm" fontWeight="700">Bedrooms</FormLabel>
              <Wrap spacing={2}>
                {["", "1", "2", "3", "4"].map((b) => (
                  <WrapItem key={b || "any"}>
                    <Button
                      size="sm"
                      variant={query.bedrooms === b ? "dark" : "outline"}
                      onClick={() => setFilter("bedrooms", b)}
                      aria-pressed={query.bedrooms === b}
                    >
                      {b ? `${b}+` : "Any"}
                    </Button>
                  </WrapItem>
                ))}
              </Wrap>
            </FormControl>
            {activeCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearAll}>
                Clear {activeCount} filter{activeCount > 1 ? "s" : ""}
              </Button>
            )}
          </Stack>
        </Box>

        {/* Results */}
        <Box>
          <Flex justify="space-between" align="center" mb={5} gap={4}>
            <Text color="ink.600" aria-live="polite">
              {designs === null ? "Loading…" : `${designs.length} design${designs.length === 1 ? "" : "s"}`}
            </Text>
            <Select w="auto" value={query.sort || "newest"} onChange={(e) => setFilter("sort", e.target.value === "newest" ? "" : e.target.value)} bg="white" aria-label="Sort">
              <option value="newest">Newest</option>
              <option value="popular">Most popular</option>
              <option value="rated">Best rated by builders</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
            </Select>
          </Flex>
          {designs !== null && designs.length === 0 ? (
            <EmptyState title="No designs match">
              <Text mb={4}>Try a wider price range or fewer filters.</Text>
              <Button variant="dark" onClick={clearAll}>Clear filters</Button>
            </EmptyState>
          ) : (
            <SimpleGrid columns={{ base: 1, sm: 2, xl: 3 }} spacing={6}>
              {designs === null
                ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} h="320px" borderRadius="lg" />)
                : designs.map((d) => <DesignCard key={d._id} design={d} owned={ownedIds.includes(d._id)} />)}
            </SimpleGrid>
          )}
        </Box>
      </Grid>
    </>
  );
}
