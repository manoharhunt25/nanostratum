import { lazy, Suspense, useEffect, useState } from "react";
import {
  AspectRatio,
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  Flex,
  Grid,
  Heading,
  HStack,
  Image,
  SimpleGrid,
  Skeleton,
  Stack,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tag,
  Text,
  Wrap,
  WrapItem,
  useToast,
} from "@chakra-ui/react";
import { CheckIcon, EditIcon, LockIcon } from "@chakra-ui/icons";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import MessageButton from "../components/MessageButton";
import ViewerLoading from "../components/ViewerLoading";
import RatingPanel from "../components/RatingPanel";
import BuildReports from "../components/BuildReports";
import { DownloadIcon } from "../components/Icons";
import { EmptyState } from "../components/PageHeader";
import { useApp } from "../context/AppProvider";
import { assetUrl } from "../config";
import { api, errorMessage } from "../lib/api";
import { downloadDesignFile } from "../lib/download";
import { CATEGORY_LABELS, fileSize, money, number } from "../lib/format";

// three.js is large, so the viewer loads only when someone opens the 3D tab
const ModelViewer = lazy(() => import("../components/ModelViewer"));


const FILE_KIND_LABELS = { gcode: "Printer G-code", blueprint: "Blueprint / plan", model: "3D model" };

function Spec({ label, value }) {
  return (
    <Box bg="ink.50" borderRadius="md" p={3}>
      <Text fontSize="xs" color="ink.500" textTransform="uppercase" letterSpacing="0.08em" fontWeight="700">
        {label}
      </Text>
      <Text fontWeight="800" fontSize="lg">
        {value}
      </Text>
    </Box>
  );
}

export default function DesignDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, cart, addToCart, ownedIds } = useApp();
  const [design, setDesign] = useState(null);
  const [error, setError] = useState(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    setDesign(null);
    setError(null);
    setActive(0);
    api
      .get(`/api/designs/${id}`)
      .then(({ data }) => setDesign(data))
      .catch((e) => setError(errorMessage(e)));
  }, [id, user]);

  if (error)
    return (
      <Box maxW="800px" mx="auto" px={4} py={16}>
        <EmptyState title="Design not found">
          <Text mb={4}>{error}</Text>
          <Button as={RouterLink} to="/designs" variant="dark">Back to designs</Button>
        </EmptyState>
      </Box>
    );

  if (!design)
    return (
      <Grid maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={8} templateColumns={{ base: "1fr", lg: "3fr 2fr" }} gap={8}>
        <Skeleton h="420px" borderRadius="lg" />
        <Skeleton h="420px" borderRadius="lg" />
      </Grid>
    );

  const owned = design.purchased || ownedIds.includes(design._id);
  const inCart = cart.some((i) => i._id === design._id);
  const canDownload = owned || design.isOwner;
  const s = design.specs || {};
  const architect = design.architect || {};

  const onDownload = async (file) => {
    try {
      await downloadDesignFile(design._id, file);
    } catch (e) {
      toast({ title: "Download failed", description: errorMessage(e), status: "error", position: "top" });
    }
  };

  return (
    <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={8}>
      <Text fontSize="sm" color="ink.500" mb={4}>
        <RouterLink to="/designs">Designs</RouterLink> / {CATEGORY_LABELS[design.category]}
      </Text>
      {/* Phones: gallery, then buying, then the description. Desktop: buying in a side column. */}
      <Grid
        templateColumns={{ base: "1fr", lg: "3fr 2fr" }}
        templateAreas={{ base: `"gallery" "side" "about"`, lg: `"gallery side" "about side"` }}
        templateRows={{ lg: "auto 1fr" }}
        gap={{ base: 6, lg: 8 }}
        alignItems="start"
      >
        {/* Gallery and 3D model */}
        <Tabs gridArea="gallery" variant="soft-rounded" colorScheme="brand" isLazy>
          <TabList mb={3}>
            <Tab fontWeight="700">Photos</Tab>
            <Tab fontWeight="700">View in 3D</Tab>
          </TabList>
          <TabPanels>
            <TabPanel p={0}>
              <Stack spacing={4}>
                <AspectRatio ratio={16 / 10} bg="white" borderRadius="lg" overflow="hidden" borderWidth="1px" borderColor="ink.100">
                  <Image src={assetUrl(design.images[active])} alt={`${design.title}, image ${active + 1}`} objectFit="cover" fallbackSrc="/brand/nanostratum-icon.svg" />
                </AspectRatio>
                {design.images.length > 1 && (
                  <HStack spacing={3}>
                    {design.images.map((img, i) => (
                      <Box
                        as="button"
                        key={img}
                        onClick={() => setActive(i)}
                        w="96px"
                        borderRadius="md"
                        overflow="hidden"
                        borderWidth="3px"
                        borderColor={i === active ? "brand.500" : "transparent"}
                        aria-label={`Show image ${i + 1}`}
                      >
                        <AspectRatio ratio={16 / 10}>
                          <Image src={assetUrl(img)} alt="" objectFit="cover" />
                        </AspectRatio>
                      </Box>
                    ))}
                  </HStack>
                )}
              </Stack>
            </TabPanel>
            <TabPanel p={0}>
              <Suspense fallback={<ViewerLoading />}>
                <ModelViewer design={design} />
              </Suspense>
            </TabPanel>
          </TabPanels>
        </Tabs>

        {/* Description, rating and build reports */}
        <Stack gridArea="about" spacing={{ base: 6, lg: 8 }}>
          <Box bg="white" p={{ base: 5, md: 6 }} borderRadius="lg" borderWidth="1px" borderColor="ink.100">
            <Heading as="h2" fontSize="xl" textTransform="uppercase" mb={3}>
              About this design
            </Heading>
            <Text whiteSpace="pre-wrap" color="ink.700">
              {design.description || design.summary}
            </Text>
            {design.customizable.length > 0 && (
              <>
                <Heading as="h3" fontSize="md" textTransform="uppercase" mt={6} mb={2}>
                  Customisable
                </Heading>
                <Wrap>
                  {design.customizable.map((c) => (
                    <WrapItem key={c}>
                      <Tag bg="brand.100">{c}</Tag>
                    </WrapItem>
                  ))}
                </Wrap>
              </>
            )}
            {design.tags.length > 0 && (
              <Wrap mt={4}>
                {design.tags.map((t) => (
                  <WrapItem key={t}>
                    <Tag variant="outline" size="sm">#{t}</Tag>
                  </WrapItem>
                ))}
              </Wrap>
            )}
          </Box>
          <RatingPanel rating={design.rating} />
          <BuildReports designId={design._id} />
        </Stack>

        {/* Purchase panel */}
        <Stack spacing={4} gridArea="side" position={{ lg: "sticky" }} top={{ lg: "88px" }}>
          <Box bg="white" p={{ base: 5, md: 6 }} borderRadius="lg" borderWidth="1px" borderColor="ink.100" borderTop="6px solid" borderTopColor="brand.500">
            <HStack spacing={2} mb={2}>
              <Badge bg="black" color="brand.500">{CATEGORY_LABELS[design.category]}</Badge>
              {design.status === "draft" && <Badge colorScheme="gray">Draft (only you can see it)</Badge>}
            </HStack>
            <Heading as="h1" fontSize={{ base: "2xl", md: "3xl" }} textTransform="uppercase">
              {design.title}
            </Heading>
            <Text color="ink.600" mt={1}>{design.summary}</Text>
            <Text fontSize="4xl" fontWeight="800" mt={4}>
              {money(design.price)}
            </Text>
            <Text fontSize="xs" color="ink.500">One-time licence to build. {Math.round(0.7 * 100)}% goes to the architect.</Text>

            <SimpleGrid columns={2} spacing={3} mt={5}>
              <Spec label="Area" value={s.areaSqFt ? `${number(s.areaSqFt)} sq ft` : "—"} />
              <Spec label="Beds / baths" value={`${s.bedrooms || 0} / ${s.bathrooms || 0}`} />
              <Spec label="Print time" value={`${s.printTimeHours || 0} h`} />
              <Spec label="Concrete" value={`${s.concreteCubicYards || 0} yd³`} />
            </SimpleGrid>

            <Stack spacing={3} mt={6}>
              {design.isOwner ? (
                <Button as={RouterLink} to={`/dashboard/designs/${design._id}/edit`} variant="dark" size="lg" leftIcon={<EditIcon />}>
                  Edit your design
                </Button>
              ) : owned ? (
                <Button variant="dark" size="lg" leftIcon={<CheckIcon />} onClick={() => navigate("/orders")}>
                  You own this design
                </Button>
              ) : inCart ? (
                <Button variant="dark" size="lg" onClick={() => navigate("/cart")}>
                  In your cart: check out
                </Button>
              ) : (
                <Button variant="brand" size="lg" onClick={() => addToCart(design)}>
                  Add to cart
                </Button>
              )}
              <Button as={RouterLink} to={`/designs/${design._id}/plan`} variant="outline" size="lg">
                Plan a build: cost and builders
              </Button>
              {!design.isOwner && architect._id && (
                <MessageButton
                  recipient={architect}
                  design={design}
                  variant="outline"
                  size="lg"
                  defaultText={`Hi ${architect.name ? architect.name.split(" ")[0] : ""}, I'm interested in "${design.title}". `}
                >
                  Ask the architect
                </MessageButton>
              )}
            </Stack>
          </Box>

          {/* Files */}
          <Box bg="white" p={5} borderRadius="lg" borderWidth="1px" borderColor="ink.100">
            <Heading as="h2" fontSize="md" textTransform="uppercase" mb={3}>
              Included files
            </Heading>
            {design.files.length === 0 ? (
              <Text color="ink.500" fontSize="sm">The architect hasn't uploaded files yet.</Text>
            ) : (
              <Stack divider={<Divider />} spacing={3}>
                {design.files.map((f) => (
                  <Flex key={f._id} align="center" justify="space-between" gap={3}>
                    <Box minW={0}>
                      <Text fontWeight="700" fontSize="sm" noOfLines={1}>{f.name}</Text>
                      <Text fontSize="xs" color="ink.500">{FILE_KIND_LABELS[f.kind]} · {fileSize(f.size)}</Text>
                    </Box>
                    {canDownload ? (
                      <Button size="sm" variant="brand" leftIcon={<DownloadIcon />} onClick={() => onDownload(f)}>
                        Download
                      </Button>
                    ) : (
                      <LockIcon color="ink.400" aria-label="Available after purchase" />
                    )}
                  </Flex>
                ))}
              </Stack>
            )}
          </Box>

          {/* Architect */}
          <Box bg="white" p={5} borderRadius="lg" borderWidth="1px" borderColor="ink.100">
            <HStack spacing={3} mb={2}>
              <Avatar name={architect.name} src={architect.pic} bg="black" color="brand.500" />
              <Box>
                <Text fontWeight="700">{architect.company || architect.name}</Text>
                <Text fontSize="sm" color="ink.500">{architect.name}{architect.location ? ` · ${architect.location}` : ""}</Text>
              </Box>
            </HStack>
            {architect.bio && <Text fontSize="sm" color="ink.600">{architect.bio}</Text>}
            <Button as={RouterLink} to={`/designs?architect=${architect._id}`} size="sm" variant="link" color="black" mt={3}>
              More from this architect →
            </Button>
          </Box>
        </Stack>
      </Grid>
    </Box>
  );
}
