import { Box, Flex, Image, Link, Text } from "@chakra-ui/react";
import { Link as RouterLink } from "react-router-dom";

export const MAKER_URL = "https://github.com/manoharhunt25";

// The Nanostratum mark (stacked print layers) with the wordmark beside it, and
// the maker's line under the wordmark, linking to the maker's GitHub profile.
// With homeTo, the mark and wordmark link home; the maker's line is its own link.
export default function Logo({ size = 32, color = "white", showName = true, nameDisplay, tagline = true, homeTo }) {
  const home = (children, label) =>
    homeTo ? (
      <Box as={RouterLink} to={homeTo} aria-label={label} display="block" _hover={{ textDecoration: "none" }}>
        {children}
      </Box>
    ) : (
      children
    );
  return (
    <Flex align="center" gap={{ base: 2, sm: 2.5 }} flexShrink={0}>
      {home(
        <Image src="/brand/nanostratum-icon.svg" alt={showName ? "" : "Nanostratum"} boxSize={{ base: `${Math.min(size, 28)}px`, sm: `${size}px` }} />,
        "Nanostratum home"
      )}
      {showName && (
        <Box display={nameDisplay} lineHeight="1">
          {home(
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
          )}
          {tagline && (
            <Link
              href={MAKER_URL}
              isExternal
              aria-label="A product of M7 Foundry (opens GitHub profile)"
              display="block"
              mt="3px"
              fontSize={{ base: "8px", sm: "9px" }}
              fontWeight="600"
              letterSpacing={{ base: "0.1em", sm: "0.16em" }}
              textTransform="uppercase"
              color={color === "white" ? "ink.300" : "ink.500"}
              whiteSpace="nowrap"
              _hover={{ color: color === "white" ? "white" : "black", textDecoration: "underline" }}
            >
              A product of{" "}
              <Text as="span" color="brand.500" fontWeight="800">
                M7 Foundry
              </Text>
            </Link>
          )}
        </Box>
      )}
    </Flex>
  );
}
