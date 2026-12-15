import { useEffect, useState } from "react";
import {
  Avatar,
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  SimpleGrid,
  Skeleton,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { SearchIcon } from "@chakra-ui/icons";
import { useSearchParams } from "react-router-dom";
import MessageButton from "../components/MessageButton";
import PageHeader, { EmptyState } from "../components/PageHeader";
import { api } from "../lib/api";
import { ROLE_LABELS } from "../lib/format";

const FILTERS = [
  ["", "All"],
  ["contractor", "Printing contractors"],
  ["supplier", "Concrete suppliers"],
  ["dealer", "Equipment dealers"],
];

export default function Providers() {
  const [params, setParams] = useSearchParams();
  const role = params.get("role") || "";
  const [search, setSearch] = useState(params.get("search") || "");
  const [providers, setProviders] = useState(null);
  const key = params.toString();

  useEffect(() => {
    setProviders(null);
    api
      .get("/api/user/providers", { params: { role: role || undefined, search: params.get("search") || undefined } })
      .then(({ data }) => setProviders(data))
      .catch(() => setProviders([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        eyebrow="Directory"
        title="Builders & suppliers"
        subtitle="Find a contractor to print your design, a supplier for printable concrete, or a dealer for equipment and service."
      />
      <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={8}>
        <Flex gap={4} mb={6} direction={{ base: "column", md: "row" }} justify="space-between">
          <Wrap spacing={2}>
            {FILTERS.map(([v, label]) => (
              <WrapItem key={v || "all"}>
                <Button size="sm" variant={role === v ? "dark" : "outline"} bg={role === v ? undefined : "white"} onClick={() => update("role", v)} aria-pressed={role === v}>
                  {label}
                </Button>
              </WrapItem>
            ))}
          </Wrap>
          <Box
            as="form"
            maxW={{ md: "320px" }}
            w="100%"
            onSubmit={(e) => {
              e.preventDefault();
              update("search", search.trim());
            }}
          >
            <InputGroup bg="white">
              <InputLeftElement pointerEvents="none">
                <SearchIcon color="ink.400" />
              </InputLeftElement>
              <Input placeholder="Name, company or location" value={search} onChange={(e) => setSearch(e.target.value)} onBlur={() => update("search", search.trim())} aria-label="Search providers" />
            </InputGroup>
          </Box>
        </Flex>

        {providers !== null && providers.length === 0 ? (
          <EmptyState title="No one found">Try another category or search.</EmptyState>
        ) : (
          <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing={5}>
            {providers === null
              ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} h="200px" borderRadius="lg" />)
              : providers.map((p) => (
                  <Flex key={p._id} direction="column" bg="white" p={5} borderRadius="lg" borderWidth="1px" borderColor="ink.100" borderTop="6px solid" borderTopColor="brand.500">
                    <HStack spacing={3} mb={3}>
                      <Avatar name={p.company || p.name} src={p.pic} bg="black" color="brand.500" />
                      <Box minW={0}>
                        <Text fontFamily="heading" fontWeight="700" fontSize="lg" noOfLines={1}>{p.company || p.name}</Text>
                        <Text fontSize="sm" color="ink.500" noOfLines={1}>{p.name}{p.location ? ` · ${p.location}` : ""}</Text>
                      </Box>
                    </HStack>
                    <Badge alignSelf="flex-start" bg="black" color="brand.500" mb={3}>{ROLE_LABELS[p.role]}</Badge>
                    <Text fontSize="sm" color="ink.600" flex="1" noOfLines={4}>{p.bio || "No description yet."}</Text>
                    <MessageButton recipient={p} mt={4} variant="dark" size="sm" alignSelf="flex-start" />
                  </Flex>
                ))}
          </SimpleGrid>
        )}
      </Box>
    </>
  );
}
