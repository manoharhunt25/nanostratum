import { Box, Button, Text } from "@chakra-ui/react";
import { Link as RouterLink } from "react-router-dom";
import { EmptyState } from "../components/PageHeader";

export default function NotFound() {
  return (
    <Box maxW="720px" mx="auto" px={4} py={16}>
      <EmptyState title="Page not found">
        <Text mb={4}>That page doesn't exist.</Text>
        <Button as={RouterLink} to="/" variant="brand">Go home</Button>
      </EmptyState>
    </Box>
  );
}
