import { Box, Flex, Heading, Progress, Stack, Text, Tooltip } from "@chakra-ui/react";

const GRADE_COLORS = { A: "green.500", B: "brand.500", C: "orange.300", D: "orange.500", E: "red.400" };

// The design's "credit value": scores estimated from its listed specs
export default function RatingPanel({ rating }) {
  if (!rating) return null;
  return (
    <Box bg="white" p={5} borderRadius="lg" borderWidth="1px" borderColor="ink.100">
      <Flex align="center" justify="space-between" mb={4} gap={3}>
        <Box>
          <Heading as="h2" fontSize="md" textTransform="uppercase">Design rating</Heading>
          <Text fontSize="xs" color="ink.500">Estimated from the listed specs. Not an engineering review.</Text>
        </Box>
        <Tooltip label={`Overall score ${rating.overall} / 100`} hasArrow>
          <Flex
            w="56px"
            h="56px"
            flexShrink={0}
            borderRadius="md"
            bg={GRADE_COLORS[rating.grade]}
            color="black"
            align="center"
            justify="center"
            fontSize="3xl"
            fontWeight="800"
            aria-label={`Grade ${rating.grade}, ${rating.overall} out of 100`}
          >
            {rating.grade}
          </Flex>
        </Tooltip>
      </Flex>
      <Stack spacing={3}>
        {rating.scores.map((s) => (
          <Box key={s.key}>
            <Flex justify="space-between" fontSize="sm">
              <Text fontWeight="700">{s.label}</Text>
              <Text color="ink.600">{s.score}</Text>
            </Flex>
            <Progress value={s.score} size="sm" borderRadius="full" bg="ink.100" sx={{ "& > div": { background: "black" } }} aria-label={`${s.label}: ${s.score} out of 100`} />
            <Text fontSize="xs" color="ink.500" mt={0.5}>{s.detail}</Text>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}
