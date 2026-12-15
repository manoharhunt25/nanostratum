import { useEffect, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AspectRatio,
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Image,
  SimpleGrid,
  Skeleton,
  Stack,
  Stat,
  StatLabel,
  StatNumber,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  useToast,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon, EditIcon, ViewIcon } from "@chakra-ui/icons";
import { Link as RouterLink } from "react-router-dom";
import PageHeader, { EmptyState } from "../components/PageHeader";
import { assetUrl } from "../config";
import { api, errorMessage } from "../lib/api";
import { CATEGORY_LABELS, date, money, ROLE_LABELS } from "../lib/format";

function StatCard({ label, value }) {
  return (
    <Stat bg="white" p={5} borderRadius="lg" borderWidth="1px" borderColor="ink.100" borderLeft="6px solid" borderLeftColor="brand.500">
      <StatLabel color="ink.500" textTransform="uppercase" letterSpacing="0.06em" fontWeight="700" fontSize="xs">
        {label}
      </StatLabel>
      <StatNumber fontSize="3xl" fontWeight="800">
        {value}
      </StatNumber>
    </Stat>
  );
}

export default function Dashboard() {
  const toast = useToast();
  const [designs, setDesigns] = useState(null);
  const [sales, setSales] = useState(null);

  const load = () => {
    api.get("/api/designs/mine").then(({ data }) => setDesigns(data)).catch(() => setDesigns([]));
    api.get("/api/orders/sales").then(({ data }) => setSales(data)).catch(() => setSales({ count: 0, revenue: 0, royalties: 0, sales: [] }));
  };
  useEffect(load, []);

  // The design waiting for confirmation in the remove dialog
  const [pending, setPending] = useState(null);
  const [removing, setRemoving] = useState(false);
  const cancelRef = useRef();

  const confirmRemove = async () => {
    setRemoving(true);
    try {
      const { data } = await api.delete(`/api/designs/${pending._id}`);
      toast({ title: data.message, status: "success", position: "top" });
      load();
    } catch (e) {
      toast({ title: "Couldn't remove the design", description: errorMessage(e), status: "error", position: "top" });
    } finally {
      setRemoving(false);
      setPending(null);
    }
  };
  const remove = (d) => setPending(d);

  return (
    <>
      <PageHeader
        eyebrow="Architect dashboard"
        title="Your designs"
        subtitle="Publish printable designs, track sales and see the royalties you've earned."
        actions={
          <Button as={RouterLink} to="/dashboard/designs/new" variant="brand" leftIcon={<AddIcon />}>
            New design
          </Button>
        }
      />
      <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={8}>
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={4} mb={8}>
          <StatCard label="Designs" value={designs ? designs.length : "–"} />
          <StatCard label="Sales" value={sales ? sales.count : "–"} />
          <StatCard label="Sales value" value={sales ? money(sales.revenue) : "–"} />
          <StatCard label={`Your royalties (${sales ? Math.round(sales.royaltyRate * 100) : 70}%)`} value={sales ? money(sales.royalties) : "–"} />
        </SimpleGrid>

        <Tabs variant="brand">
          <TabList maxW="360px" mb={5}>
            <Tab>Designs</Tab>
            <Tab>Sales</Tab>
          </TabList>
          <TabPanels>
            <TabPanel p={0}>
              {designs === null ? (
                <Skeleton h="200px" borderRadius="lg" />
              ) : designs.length === 0 ? (
                <EmptyState title="No designs yet">
                  <Text mb={4}>Publish your first printable design and start earning royalties.</Text>
                  <Button as={RouterLink} to="/dashboard/designs/new" variant="brand" leftIcon={<AddIcon />}>New design</Button>
                </EmptyState>
              ) : (
                <Stack spacing={3}>
                  {designs.map((d) => (
                    <Flex key={d._id} bg="white" p={3} borderRadius="lg" borderWidth="1px" borderColor="ink.100" align="center" gap={4} direction={{ base: "column", md: "row" }}>
                      <Box w={{ base: "100%", md: "140px" }} flexShrink={0}>
                        <AspectRatio ratio={16 / 10} borderRadius="md" overflow="hidden">
                          <Image src={assetUrl(d.images[0])} alt="" objectFit="cover" fallbackSrc="/brand/nanostratum-icon.svg" />
                        </AspectRatio>
                      </Box>
                      <Box flex="1" minW={0} w="100%">
                        <HStack spacing={2} mb={1}>
                          <Text fontFamily="heading" fontWeight="700" fontSize="lg" noOfLines={1}>{d.title}</Text>
                          <Badge bg={d.status === "published" ? "brand.500" : "ink.200"} color="black">{d.status}</Badge>
                        </HStack>
                        <Text fontSize="sm" color="ink.500">
                          {CATEGORY_LABELS[d.category]} · {money(d.price)} · {d.salesCount} sold · {d.files.length} file{d.files.length === 1 ? "" : "s"}
                        </Text>
                      </Box>
                      <HStack spacing={1}>
                        <IconButton as={RouterLink} to={`/designs/${d._id}`} icon={<ViewIcon />} aria-label={`View ${d.title}`} variant="ghost" />
                        <IconButton as={RouterLink} to={`/dashboard/designs/${d._id}/edit`} icon={<EditIcon />} aria-label={`Edit ${d.title}`} variant="ghost" />
                        <IconButton icon={<DeleteIcon />} aria-label={`Remove ${d.title}`} variant="ghost" onClick={() => remove(d)} />
                      </HStack>
                    </Flex>
                  ))}
                </Stack>
              )}
            </TabPanel>
            <TabPanel p={0}>
              {sales === null ? (
                <Skeleton h="200px" borderRadius="lg" />
              ) : sales.sales.length === 0 ? (
                <EmptyState title="No sales yet">Sales of your designs will appear here.</EmptyState>
              ) : (
                <Stack spacing={3}>
                  {sales.sales.map((s) => (
                    <Box key={`${s.orderId}-${s.design}`} bg="white" p={4} borderRadius="lg" borderWidth="1px" borderColor="ink.100">
                      <Flex justify="space-between" gap={3} flexWrap="wrap">
                        <Box>
                          <Text fontWeight="700">{s.title}</Text>
                          <Text fontSize="sm" color="ink.500">
                            {date(s.date)} · bought by {s.buyer ? `${s.buyer.name}${s.buyer.company ? ` (${s.buyer.company})` : ""}, ${ROLE_LABELS[s.buyer.role] || ""}` : "a buyer"}
                          </Text>
                        </Box>
                        <Box textAlign="right">
                          <Text fontWeight="800">{money(s.royalty)}</Text>
                          <Text fontSize="xs" color="ink.500">royalty on {money(s.price)}</Text>
                        </Box>
                      </Flex>
                      {s.customization && (
                        <Text mt={2} fontSize="sm" bg="brand.50" p={2} borderRadius="md">
                          <b>Customisation request:</b> {s.customization}
                        </Text>
                      )}
                    </Box>
                  ))}
                </Stack>
              )}
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>

      <AlertDialog isOpen={Boolean(pending)} leastDestructiveRef={cancelRef} onClose={() => !removing && setPending(null)} isCentered>
        <AlertDialogOverlay bg="blackAlpha.700">
          <AlertDialogContent mx={3}>
            <AlertDialogHeader fontFamily="heading" textTransform="uppercase">
              {pending && pending.salesCount > 0 ? "Unpublish design?" : "Delete design?"}
            </AlertDialogHeader>
            <AlertDialogBody>
              {pending && pending.salesCount > 0 ? (
                <>
                  <b>{pending.title}</b> has been bought, so it will be unpublished instead of deleted. It leaves the
                  library, and buyers keep access to their files.
                </>
              ) : (
                <>
                  <b>{pending && pending.title}</b> and its files will be deleted permanently. This can't be undone.
                </>
              )}
            </AlertDialogBody>
            <AlertDialogFooter gap={2}>
              <Button ref={cancelRef} variant="ghost" onClick={() => setPending(null)} isDisabled={removing}>
                Cancel
              </Button>
              <Button colorScheme="red" onClick={confirmRemove} isLoading={removing}>
                {pending && pending.salesCount > 0 ? "Unpublish" : "Delete"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </>
  );
}
