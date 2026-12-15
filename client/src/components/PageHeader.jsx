import { Box, Flex, Heading, Text } from "@chakra-ui/react";

// Black title band used at the top of most pages
export default function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <Box bg="black" color="white" borderBottom="1px solid" borderColor="ink.800">
      <Flex
        maxW="1280px"
        mx="auto"
        px={{ base: 4, md: 5 }}
        py={{ base: 8, md: 10 }}
        direction={{ base: "column", md: "row" }}
        align={{ base: "flex-start", md: "flex-end" }}
        justify="space-between"
        gap={4}
      >
        <Box>
          {eyebrow && (
            <Text color="brand.500" fontFamily="heading" fontWeight="700" letterSpacing="0.2em" fontSize="sm" mb={2} textTransform="uppercase">
              {eyebrow}
            </Text>
          )}
          <Heading as="h1" fontSize={{ base: "3xl", md: "4xl" }} textTransform="uppercase">
            {title}
          </Heading>
          <Box w="60px" h="5px" bg="brand.500" mt={3} />
          {subtitle && (
            <Text mt={3} color="ink.200" maxW="640px">
              {subtitle}
            </Text>
          )}
        </Box>
        {actions}
      </Flex>
    </Box>
  );
}

export function EmptyState({ title, children }) {
  return (
    <Box textAlign="center" py={16} px={6} bg="white" borderRadius="lg" borderWidth="1px" borderColor="ink.100">
      <Heading as="h2" fontSize="xl" textTransform="uppercase" mb={2}>
        {title}
      </Heading>
      <Box color="ink.500">{children}</Box>
    </Box>
  );
}
