import { useState } from "react";
import { Badge, Box, Button, FormControl, FormLabel, Input, SimpleGrid, Stack, Text, Textarea, useToast } from "@chakra-ui/react";
import PageHeader from "../components/PageHeader";
import { useApp } from "../context/AppProvider";
import { api, errorMessage } from "../lib/api";
import { ROLE_LABELS } from "../lib/format";

export default function Profile() {
  const { user, setUser } = useApp();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, company: user.company || "", location: user.location || "", bio: user.bio || "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.put("/api/user/me", form);
      setUser({ ...user, ...data });
      toast({ title: "Profile saved", status: "success", position: "top" });
    } catch (error) {
      toast({ title: "Couldn't save", description: errorMessage(error), status: "error", position: "top" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Your account" title="Profile" />
      <Box maxW="720px" mx="auto" px={{ base: 4, md: 5 }} py={8}>
        <Stack as="form" onSubmit={save} spacing={5} bg="white" p={{ base: 5, md: 8 }} borderRadius="lg" borderWidth="1px" borderColor="ink.100">
          <Box>
            <Text fontSize="sm" color="ink.500">{user.email}</Text>
            <Badge bg="black" color="brand.500" mt={1}>{ROLE_LABELS[user.role]}</Badge>
          </Box>
          <FormControl isRequired>
            <FormLabel>Full name</FormLabel>
            <Input value={form.name} onChange={set("name")} maxLength={80} />
          </FormControl>
          <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
            <FormControl>
              <FormLabel>Company</FormLabel>
              <Input value={form.company} onChange={set("company")} maxLength={120} />
            </FormControl>
            <FormControl>
              <FormLabel>Location</FormLabel>
              <Input value={form.location} onChange={set("location")} maxLength={120} />
            </FormControl>
          </SimpleGrid>
          <FormControl>
            <FormLabel>About you or your business</FormLabel>
            <Textarea value={form.bio} onChange={set("bio")} rows={5} maxLength={1000} />
            <Text fontSize="xs" color="ink.500" mt={1}>
              {user.role === "customer" ? "Shown to people you message." : "Shown on your designs and in the directory."}
            </Text>
          </FormControl>
          <Button type="submit" variant="brand" alignSelf="flex-end" isLoading={busy}>
            Save profile
          </Button>
        </Stack>
      </Box>
    </>
  );
}
