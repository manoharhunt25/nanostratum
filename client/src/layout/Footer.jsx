import { Box, Link, SimpleGrid, Stack, Text } from "@chakra-ui/react";
import { Link as RouterLink } from "react-router-dom";
import Logo from "../components/Logo";

export default function Footer() {
  return (
    <Box as="footer" bg="black" color="ink.300" borderTop="4px solid" borderColor="brand.500" mt={16}>
      <SimpleGrid maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={10} columns={{ base: 1, md: 3 }} spacing={8}>
        <Stack spacing={3}>
          <Logo size={34} />
          <Text fontSize="sm" maxW="320px">
            One marketplace for 3D printed construction: designs from architects, printing from contractors, mixes from suppliers.
          </Text>
        </Stack>
        <Stack spacing={2} fontSize="sm">
          <Text color="white" fontWeight="700" textTransform="uppercase" letterSpacing="0.08em">Marketplace</Text>
          <Link as={RouterLink} to="/designs">Browse designs</Link>
          <Link as={RouterLink} to="/providers">Builders & suppliers</Link>
          <Link as={RouterLink} to="/register">Sell your designs</Link>
        </Stack>
        <Stack spacing={2} fontSize="xs">
          <Text color="white" fontWeight="700" textTransform="uppercase" letterSpacing="0.08em" fontSize="sm">About</Text>
          <Text>
            A portfolio project: a working prototype with demo data. Checkout is a demo and no payments are taken.
          </Text>
          <Text>Cost, material and CO2 figures in the build planner are estimates, not quotes.</Text>
        </Stack>
      </SimpleGrid>
      <Box borderTop="1px solid" borderColor="whiteAlpha.200">
        <Text maxW="1280px" mx="auto" px={{ base: 4, md: 5 }} py={4} fontSize="xs" letterSpacing="0.2em" textTransform="uppercase" color="ink.300">
          A product of{" "}
          <Text as="span" color="brand.500" fontWeight="700">
            M7 Foundry
          </Text>
        </Text>
      </Box>
    </Box>
  );
}
