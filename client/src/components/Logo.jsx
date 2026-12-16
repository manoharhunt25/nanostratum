import { Box, Flex, Image, Text } from "@chakra-ui/react";

// The Nanostratum mark (stacked print layers) with the wordmark beside it,
// and the maker's line under the wordmark
export default function Logo({ size = 32, color = "white", showName = true, nameDisplay, tagline = true }) {
  return (
    <Flex align="center" gap={{ base: 2, sm: 2.5 }} flexShrink={0}>
      <Image src="/brand/nanostratum-icon.svg" alt={showName ? "" : "Nanostratum"} boxSize={{ base: `${Math.min(size, 28)}px`, sm: `${size}px` }} />
      {showName && (
        <Box display={nameDisplay} lineHeight="1">
          <Text
            as="span"
            display="block"
            fontFamily="heading"
            fontWeight="800"
            letterSpacing={{ base: "0.06em", sm: "0.14em" }}
            textTransform="uppercase"
            color={color}
            fontSize={size >= 32 ? { base: "sm", sm: "lg" } : "md"}
            lineHeight="1.1"
          >
            Nanostratum
          </Text>
          {tagline && (
            <Text as="span" display="block" mt="3px" fontSize={{ base: "8px", sm: "9px" }} fontWeight="600" letterSpacing={{ base: "0.1em", sm: "0.16em" }} textTransform="uppercase" color={color === "white" ? "ink.300" : "ink.500"} whiteSpace="nowrap">
              A product of{" "}
              <Text as="span" color="brand.500" fontWeight="800">
                M7 Foundry
              </Text>
            </Text>
          )}
        </Box>
      )}
    </Flex>
  );
}
