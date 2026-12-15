import { AspectRatio, Badge, Box, Flex, HStack, Image, LinkBox, LinkOverlay, Text } from "@chakra-ui/react";
import { Link as RouterLink } from "react-router-dom";
import { assetUrl } from "../config";
import { CATEGORY_LABELS, money, number } from "../lib/format";

export function SpecLine({ specs }) {
  const parts = [];
  if (specs.areaSqFt) parts.push(`${number(specs.areaSqFt)} sq ft`);
  if (specs.bedrooms) parts.push(`${specs.bedrooms} bd`);
  if (specs.bathrooms) parts.push(`${specs.bathrooms} ba`);
  if (specs.printTimeHours) parts.push(`${specs.printTimeHours} h print`);
  return (
    <Text fontSize="sm" color="ink.500" noOfLines={1}>
      {parts.join(" · ") || "—"}
    </Text>
  );
}

export default function DesignCard({ design, owned }) {
  const architect = design.architect || {};
  return (
    <LinkBox
      as="article"
      bg="white"
      borderRadius="lg"
      overflow="hidden"
      borderWidth="1px"
      borderColor="ink.100"
      boxShadow="sm"
      transition="transform 0.15s, box-shadow 0.15s"
      _hover={{ transform: "translateY(-3px)", boxShadow: "lg" }}
    >
      <Box position="relative">
        <AspectRatio ratio={16 / 10}>
          <Image src={assetUrl(design.images && design.images[0])} alt="" objectFit="cover" fallbackSrc="/brand/nanostratum-icon.svg" />
        </AspectRatio>
        <HStack position="absolute" top={3} left={3} spacing={2}>
          <Badge bg="black" color="brand.500" px={2} py={0.5} borderRadius="sm">
            {CATEGORY_LABELS[design.category] || design.category}
          </Badge>
          {design.rating && (
            <Badge bg="white" color="black" px={2} py={0.5} borderRadius="sm" title="Design grade, estimated from the listed specs">
              Grade {design.rating.grade}
            </Badge>
          )}
          {owned && (
            <Badge bg="brand.500" color="black" px={2} py={0.5} borderRadius="sm">
              Owned
            </Badge>
          )}
        </HStack>
      </Box>
      <Box p={4}>
        <LinkOverlay as={RouterLink} to={`/designs/${design._id}`}>
          <Text fontFamily="heading" fontWeight="700" fontSize="lg" noOfLines={1}>
            {design.title}
          </Text>
        </LinkOverlay>
        <Text fontSize="sm" color="ink.600" noOfLines={1} mb={2}>
          by {architect.company || architect.name || "Unknown architect"}
        </Text>
        <SpecLine specs={design.specs || {}} />
        <Flex mt={3} align="center" justify="space-between">
          <Text fontWeight="800" fontSize="xl">
            {money(design.price)}
          </Text>
          {(design.salesCount > 0 || design.reviewCount > 0) && (
            <Text fontSize="xs" color="ink.500">
              {design.reviewCount > 0 && `★ ${design.ratingAvg} · `}
              {design.salesCount > 0 && `${design.salesCount} sold`}
            </Text>
          )}
        </Flex>
      </Box>
    </LinkBox>
  );
}
