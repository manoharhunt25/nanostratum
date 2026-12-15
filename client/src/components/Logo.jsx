import { Flex, Image, Text } from "@chakra-ui/react";

// The Nanostratum mark (stacked print layers) with the wordmark beside it
export default function Logo({ size = 32, color = "white", showName = true, nameDisplay }) {
  return (
    <Flex align="center" gap={2.5} flexShrink={0}>
      <Image src="/brand/nanostratum-icon.svg" alt={showName ? "" : "Nanostratum"} boxSize={`${size}px`} />
      {showName && (
        <Text
          as="span"
          fontFamily="heading"
          fontWeight="800"
          letterSpacing="0.14em"
          textTransform="uppercase"
          color={color}
          fontSize={size >= 32 ? "lg" : "md"}
          display={nameDisplay}
        >
          Nanostratum
        </Text>
      )}
    </Flex>
  );
}
