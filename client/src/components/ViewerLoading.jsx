import { Flex, Spinner } from "@chakra-ui/react";

// Shown while the 3D viewer's code downloads
export default function ViewerLoading({ h = "420px" }) {
  return (
    <Flex h={h} align="center" justify="center" bg="ink.50" borderRadius="lg">
      <Spinner size="lg" thickness="4px" color="brand.500" />
    </Flex>
  );
}
