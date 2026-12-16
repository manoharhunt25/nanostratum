import { useEffect, useState } from "react";
import { Box, Button, Flex, Heading, HStack, Image, SimpleGrid, Skeleton, Stack, Text } from "@chakra-ui/react";
import { ArrowForwardIcon } from "@chakra-ui/icons";
import { Link as RouterLink } from "react-router-dom";
import DesignCard from "../components/DesignCard";
import { useApp } from "../context/AppProvider";
import { api } from "../lib/api";

const AUDIENCES = [
  { title: "Architects", text: "Publish printable designs and earn a 70% royalty every time a builder buys one." },
  { title: "Builders & customers", text: "Browse a library of designs, ask for changes, and download G-code and blueprints." },
  { title: "Printing contractors", text: "Get found by people who already have a design and need it printed." },
  { title: "Suppliers & dealers", text: "Offer printable concrete mixes, equipment and service to every project." },
];

const STEPS = [
  { n: "01", title: "Find a design", text: "Filter by type, size, bedrooms and budget." },
  { n: "02", title: "Plan it", text: "View it in 3D, pick add-ons and a concrete mix, and see the cost and print time." },
  { n: "03", title: "Print it", text: "Download the files and send the plan to a printing contractor near you." },
];

const GREENER = [
  { title: "Compare concrete mixes", text: "The build planner shows the CO2 in each build's concrete, so you can weigh a low-carbon mix against cost." },
  { title: "Less formwork waste", text: "Printed walls go down layer by layer from the design file, with no timber forms to build and throw away." },
  { title: "Learn from real builds", text: "Builders report print hours and lessons on each design, so the next build goes faster." },
];

export default function Home() {
  const { ownedIds } = useApp();
  const [featured, setFeatured] = useState(null);

  useEffect(() => {
    api
      .get("/api/designs", { params: { sort: "popular", limit: 6 } })
      .then(({ data }) => setFeatured(data))
      .catch(() => setFeatured([]));
  }, []);

  return (
    <>
      {/* Hero */}
      <Box bg="black" color="white" position="relative" overflow="hidden">
        <Box
          position="absolute"
          bottom="0"
          left={{ base: "50%", lg: "72%" }}
          transform="translateX(-50%)"
          w={{ base: "180%", lg: "90%" }}
          h={{ base: "18%", md: "30%" }}
          display={{ base: "block", lg: "none" }}
          bg="brand.500"
          clipPath="polygon(50% 0, 100% 100%, 0 100%)"
          aria-hidden="true"
        />
        {/* A design part-way through printing, rendered from its 3D model */}
        <Box position="absolute" right={{ lg: "-2%", xl: "2%" }} bottom="0" h="100%" w={{ lg: "56%", xl: "52%" }} display={{ base: "none", lg: "block" }} aria-hidden="true">
          <Box position="absolute" left="0" right="0" bottom="0" h="6px" bg="brand.500" />
          <Image src="/hero-print.png" alt="" position="absolute" bottom="-4%" right="0" w="100%" maxH="112%" objectFit="contain" objectPosition="bottom right" />
        </Box>
        <Flex position="relative" maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={{ base: 16, md: 24 }} minH={{ md: "520px" }} align="center">
          <Box maxW="620px" pb={{ base: 24, lg: 0 }}>
            <Text color="brand.500" fontFamily="heading" fontWeight="700" letterSpacing="0.2em" fontSize="sm" mb={3}>
              NANOSTRATUM
            </Text>
            <Heading as="h1" fontSize={{ base: "4xl", md: "6xl" }} lineHeight="1" textTransform="uppercase">
              Designs ready
              <br />
              to print.
            </Heading>
            <Box w="80px" h="6px" bg="brand.500" mt={5} />
            <Text mt={5} fontSize={{ base: "md", md: "xl" }} color="ink.200">
              One place for 3D printed construction: buy a design from an architect, customise it, and connect with the
              contractors and suppliers who will build it.
            </Text>
            <HStack mt={8} spacing={3} flexWrap="wrap">
              <Button as={RouterLink} to="/designs" variant="brand" size="lg" rightIcon={<ArrowForwardIcon />}>
                Browse designs
              </Button>
              <Button as={RouterLink} to="/register" size="lg" variant="outline" color="white" borderColor="whiteAlpha.600" _hover={{ bg: "whiteAlpha.200" }}>
                Sell your designs
              </Button>
            </HStack>
          </Box>
        </Flex>
      </Box>

      {/* Who it's for */}
      <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} mt={-10} position="relative">
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={4}>
          {AUDIENCES.map((a) => (
            <Box key={a.title} bg="white" p={6} borderRadius="lg" boxShadow="md" borderTop="6px solid" borderColor="brand.500">
              <Heading as="h3" fontSize="lg" textTransform="uppercase" mb={2}>
                {a.title}
              </Heading>
              <Text color="ink.600" fontSize="sm">
                {a.text}
              </Text>
            </Box>
          ))}
        </SimpleGrid>
      </Box>

      {/* Featured designs */}
      <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} mt={16}>
        <Flex align="flex-end" justify="space-between" mb={6} gap={4}>
          <Box>
            <Heading as="h2" fontSize={{ base: "2xl", md: "3xl" }} textTransform="uppercase">
              Popular designs
            </Heading>
            <Box w="50px" h="4px" bg="brand.500" mt={2} />
          </Box>
          <Button as={RouterLink} to="/designs" variant="dark" size="sm" rightIcon={<ArrowForwardIcon />}>
            See all
          </Button>
        </Flex>
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 3 }} spacing={6}>
          {featured === null
            ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} h="320px" borderRadius="lg" />)
            : featured.map((d) => <DesignCard key={d._id} design={d} owned={ownedIds.includes(d._id)} />)}
        </SimpleGrid>
        {featured && featured.length === 0 && (
          <Text color="ink.500" textAlign="center" py={10}>
            No designs yet. Architects can publish the first one from their dashboard.
          </Text>
        )}
      </Box>

      {/* How it works */}
      <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} mt={20}>
        <Heading as="h2" fontSize={{ base: "2xl", md: "3xl" }} textTransform="uppercase">
          How it works
        </Heading>
        <Box w="50px" h="4px" bg="brand.500" mt={2} mb={8} />
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
          {STEPS.map((s) => (
            <Stack key={s.n} direction="row" spacing={4} align="flex-start">
              <Text fontFamily="heading" fontWeight="800" fontSize="4xl" color="brand.500" lineHeight="1">
                {s.n}
              </Text>
              <Box>
                <Heading as="h3" fontSize="lg" textTransform="uppercase">
                  {s.title}
                </Heading>
                <Text color="ink.600">{s.text}</Text>
              </Box>
            </Stack>
          ))}
        </SimpleGrid>
      </Box>

      {/* Building with less waste */}
      <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} mt={20}>
        <Box bg="black" color="white" borderRadius="xl" p={{ base: 8, md: 12 }}>
          <Heading as="h2" fontSize={{ base: "2xl", md: "3xl" }} textTransform="uppercase">
            Build with less waste
          </Heading>
          <Box w="50px" h="4px" bg="brand.500" mt={2} mb={8} />
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={8}>
            {GREENER.map((g) => (
              <Box key={g.title}>
                <Heading as="h3" fontSize="lg" textTransform="uppercase" color="brand.500" mb={2}>
                  {g.title}
                </Heading>
                <Text color="ink.200">{g.text}</Text>
              </Box>
            ))}
          </SimpleGrid>
        </Box>
      </Box>

      {/* Call to action */}
      <Box maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} mt={20}>
        <Flex bg="brand.500" borderRadius="xl" p={{ base: 8, md: 12 }} direction={{ base: "column", md: "row" }} align={{ md: "center" }} justify="space-between" gap={6}>
          <Box>
            <Heading as="h2" fontSize={{ base: "2xl", md: "3xl" }} textTransform="uppercase">
              Build with printed concrete
            </Heading>
            <Text mt={2} maxW="560px">
              Contractors, suppliers and dealers: list your business so builders with a design in hand can find you.
            </Text>
          </Box>
          <HStack spacing={3} flexWrap="wrap">
            <Button as={RouterLink} to="/providers" variant="dark" size="lg">
              Find a builder
            </Button>
            <Button as={RouterLink} to="/register" bg="white" color="black" size="lg" _hover={{ bg: "ink.100" }}>
              List your business
            </Button>
          </HStack>
        </Flex>
      </Box>
    </>
  );
}
