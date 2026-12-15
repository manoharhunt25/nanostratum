import { useState } from "react";
import {
  Alert,
  AlertIcon,
  AspectRatio,
  Box,
  Button,
  CloseButton,
  Divider,
  Flex,
  Grid,
  Heading,
  IconButton,
  Image,
  Stack,
  Text,
  Textarea,
  useToast,
} from "@chakra-ui/react";
import { DeleteIcon } from "@chakra-ui/icons";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import PageHeader, { EmptyState } from "../components/PageHeader";
import { useApp } from "../context/AppProvider";
import { assetUrl } from "../config";
import { api, errorMessage } from "../lib/api";
import { money } from "../lib/format";

export default function Cart() {
  const { user, cart, removeFromCart, setCustomization, clearCart, refreshOwned, cartNotice, dismissCartNotice } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [placing, setPlacing] = useState(false);

  const total = cart.reduce((s, i) => s + i.price, 0);

  const checkout = async () => {
    if (!user) return navigate("/login", { state: { from: location.pathname } });
    setPlacing(true);
    try {
      const { data: order } = await api.post("/api/orders", {
        items: cart.map((i) => ({ designId: i._id, customization: i.customization })),
      });
      clearCart();
      await refreshOwned();
      navigate(`/orders?placed=${order._id}`);
    } catch (error) {
      toast({ title: "Checkout failed", description: errorMessage(error), status: "error", position: "top", duration: 8000 });
    } finally {
      setPlacing(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Checkout" title="Your cart" />
      <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={8}>
        {cartNotice.length > 0 && (
          <Alert status="info" borderRadius="md" mb={6} alignItems="flex-start">
            <AlertIcon />
            <Box flex="1">
              {cartNotice.map((n, i) => (
                <Text key={i}>
                  Removed <b>{n.title}</b> from your cart: {n.reason}.
                </Text>
              ))}
            </Box>
            <CloseButton size="sm" aria-label="Dismiss" onClick={dismissCartNotice} />
          </Alert>
        )}
        {cart.length === 0 ? (
          <EmptyState title="Your cart is empty">
            <Text mb={4}>Find a design you'd like to build.</Text>
            <Button as={RouterLink} to="/designs" variant="brand">Browse designs</Button>
          </EmptyState>
        ) : (
          <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={8} alignItems="start">
            <Stack spacing={4}>
              {cart.map((item) => (
                <Flex key={item._id} bg="white" p={4} borderRadius="lg" borderWidth="1px" borderColor="ink.100" gap={4} direction={{ base: "column", sm: "row" }}>
                  <Box w={{ base: "100%", sm: "180px" }} flexShrink={0}>
                    <AspectRatio ratio={16 / 10} borderRadius="md" overflow="hidden">
                      <Image src={assetUrl(item.image)} alt="" objectFit="cover" fallbackSrc="/brand/nanostratum-icon.svg" />
                    </AspectRatio>
                  </Box>
                  <Box flex="1" minW={0}>
                    <Flex justify="space-between" gap={3}>
                      <Box minW={0}>
                        <Text as={RouterLink} to={`/designs/${item._id}`} fontFamily="heading" fontWeight="700" fontSize="lg" noOfLines={1}>
                          {item.title}
                        </Text>
                        <Text fontSize="sm" color="ink.500">by {item.architectName}</Text>
                      </Box>
                      <Flex align="flex-start" gap={2}>
                        <Text fontWeight="800" fontSize="lg">{money(item.price)}</Text>
                        <IconButton size="sm" variant="ghost" icon={<DeleteIcon />} aria-label={`Remove ${item.title}`} onClick={() => removeFromCart(item._id)} />
                      </Flex>
                    </Flex>
                    <Textarea
                      mt={3}
                      size="sm"
                      rows={2}
                      maxLength={1000}
                      placeholder="Customisation notes for the architect (optional), e.g. swap the study for a third bedroom"
                      value={item.customization}
                      onChange={(e) => setCustomization(item._id, e.target.value)}
                      aria-label={`Customisation notes for ${item.title}`}
                    />
                  </Box>
                </Flex>
              ))}
            </Stack>

            <Box bg="white" p={6} borderRadius="lg" borderWidth="1px" borderColor="ink.100" borderTop="6px solid" borderTopColor="brand.500" position={{ lg: "sticky" }} top={{ lg: "88px" }}>
              <Heading as="h2" fontSize="lg" textTransform="uppercase" mb={4}>
                Order summary
              </Heading>
              <Stack spacing={2} fontSize="sm">
                {cart.map((i) => (
                  <Flex key={i._id} justify="space-between" gap={3}>
                    <Text noOfLines={1}>{i.title}</Text>
                    <Text>{money(i.price)}</Text>
                  </Flex>
                ))}
              </Stack>
              <Divider my={4} />
              <Flex justify="space-between" fontWeight="800" fontSize="xl">
                <Text>Total</Text>
                <Text>{money(total)}</Text>
              </Flex>
              <Alert status="info" mt={4} borderRadius="md" fontSize="sm" bg="brand.50">
                <AlertIcon color="black" />
                Demo checkout: no payment is taken. Placing the order unlocks the design files.
              </Alert>
              <Button mt={4} w="100%" variant="brand" size="lg" isLoading={placing} onClick={checkout}>
                {user ? "Place order" : "Log in to check out"}
              </Button>
            </Box>
          </Grid>
        )}
      </Box>
    </>
  );
}
