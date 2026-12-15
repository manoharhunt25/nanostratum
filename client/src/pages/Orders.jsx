import { useEffect, useState } from "react";
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Divider,
  Flex,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@chakra-ui/react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import PageHeader, { EmptyState } from "../components/PageHeader";
import { DownloadIcon } from "../components/Icons";
import { api, errorMessage } from "../lib/api";
import { downloadDesignFile } from "../lib/download";
import { date, fileSize, money } from "../lib/format";

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [params] = useSearchParams();
  const placed = params.get("placed");
  const toast = useToast();

  useEffect(() => {
    api
      .get("/api/orders/mine")
      .then(({ data }) => setOrders(data))
      .catch((e) => {
        setOrders([]);
        toast({ title: "Couldn't load orders", description: errorMessage(e), status: "error", position: "top" });
      });
  }, [toast]);

  const onDownload = async (designId, file) => {
    try {
      await downloadDesignFile(designId, file);
    } catch (e) {
      toast({ title: "Download failed", description: errorMessage(e), status: "error", position: "top" });
    }
  };

  return (
    <>
      <PageHeader eyebrow="Your account" title="My orders" subtitle="Download the files for every design you've bought." />
      <Box maxW="1000px" mx="auto" px={{ base: 4, md: 5 }} py={8}>
        {placed && (
          <Alert status="success" mb={6} borderRadius="lg">
            <AlertIcon />
            Order placed. Your files are ready to download below.
          </Alert>
        )}
        {orders === null ? (
          <Stack spacing={4}>
            <Skeleton h="160px" borderRadius="lg" />
            <Skeleton h="160px" borderRadius="lg" />
          </Stack>
        ) : orders.length === 0 ? (
          <EmptyState title="No orders yet">
            <Text mb={4}>Designs you buy will appear here with their files.</Text>
            <Button as={RouterLink} to="/designs" variant="brand">Browse designs</Button>
          </EmptyState>
        ) : (
          <Stack spacing={5}>
            {orders.map((o) => (
              <Box
                key={o._id}
                bg="white"
                borderRadius="lg"
                borderWidth={o._id === placed ? "3px" : "1px"}
                borderColor={o._id === placed ? "brand.500" : "ink.100"}
                overflow="hidden"
              >
                <Flex bg="ink.50" px={5} py={3} justify="space-between" fontSize="sm" flexWrap="wrap" gap={2}>
                  <Text>
                    <b>Order</b> #{o._id.slice(-8).toUpperCase()} · {date(o.createdAt)}
                  </Text>
                  <Text fontWeight="800">{money(o.total)}</Text>
                </Flex>
                <Stack divider={<Divider />} spacing={0}>
                  {o.items.map((it) => (
                    <Box key={it._id} px={5} py={4}>
                      <Flex justify="space-between" gap={3} mb={2}>
                        <Box>
                          <Text as={RouterLink} to={`/designs/${it.design ? it.design._id : ""}`} fontFamily="heading" fontWeight="700" fontSize="lg">
                            {it.title}
                          </Text>
                          <Text fontSize="sm" color="ink.500">
                            by {it.architect ? it.architect.company || it.architect.name : "architect"}
                          </Text>
                        </Box>
                        <Text fontWeight="700">{money(it.price)}</Text>
                      </Flex>
                      {it.customization && (
                        <Text fontSize="sm" color="ink.600" bg="brand.50" p={2} borderRadius="md" mb={3}>
                          <b>Your notes:</b> {it.customization}
                        </Text>
                      )}
                      <Flex gap={2} flexWrap="wrap">
                        {(it.design ? it.design.files : []).map((f) => (
                          <Button key={f._id} size="sm" variant="outline" leftIcon={<DownloadIcon />} onClick={() => onDownload(it.design._id, f)}>
                            {f.name} <Text as="span" color="ink.400" ml={1}>({fileSize(f.size)})</Text>
                          </Button>
                        ))}
                        {it.design && it.design.files.length === 0 && (
                          <Text fontSize="sm" color="ink.500">No files uploaded yet. Message the architect.</Text>
                        )}
                      </Flex>
                    </Box>
                  ))}
                </Stack>
              </Box>
            ))}
          </Stack>
        )}
      </Box>
    </>
  );
}
