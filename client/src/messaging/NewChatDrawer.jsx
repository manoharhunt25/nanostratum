import { useState } from "react";
import {
  Box,
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  Input,
  Spinner,
  Text,
  useDisclosure,
  useToast,
} from "@chakra-ui/react";
import { SearchIcon } from "@chakra-ui/icons";
import { useApp } from "../context/AppProvider";
import { api, errorMessage } from "../lib/api";
import UserListItem from "./UserListItem";
import ChatLoading from "./ChatLoading";

// Search anyone on the marketplace by name or company and open a chat with them
export default function NewChatDrawer() {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { chats, setChats, setSelectedChat } = useApp();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [opening, setOpening] = useState(false);

  const runSearch = async (e) => {
    e.preventDefault();
    if (!search.trim()) return;
    setLoading(true);
    try {
      const { data } = await api.get("/api/user", { params: { search: search.trim() } });
      setResults(data);
    } catch (error) {
      toast({ title: "Search failed", description: errorMessage(error), status: "error", position: "top" });
    } finally {
      setLoading(false);
    }
  };

  const open = async (userId) => {
    setOpening(true);
    try {
      const { data } = await api.post("/api/chat", { userId });
      if (!chats.find((c) => c._id === data._id)) setChats([data, ...chats]);
      setSelectedChat(data);
      onClose();
    } catch (error) {
      toast({ title: "Couldn't open the chat", description: errorMessage(error), status: "error", position: "top" });
    } finally {
      setOpening(false);
    }
  };

  return (
    <>
      <Button size="sm" variant="brand" leftIcon={<SearchIcon />} onClick={onOpen}>
        Find people
      </Button>
      <Drawer placement="left" isOpen={isOpen} onClose={onClose}>
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton color="white" />
          <DrawerHeader bg="black" color="white" borderBottom="4px solid" borderColor="brand.500" fontFamily="heading" textTransform="uppercase">
            Find people
          </DrawerHeader>
          <DrawerBody pt={4}>
            <Box as="form" display="flex" gap={2} pb={3} onSubmit={runSearch}>
              <Input placeholder="Name or company" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
              <Button type="submit" variant="brand">Go</Button>
            </Box>
            {loading ? (
              <ChatLoading />
            ) : results && results.length === 0 ? (
              <Text color="ink.500" fontSize="sm">No one found.</Text>
            ) : (
              (results || []).map((u) => <UserListItem key={u._id} user={u} handleFunction={() => open(u._id)} />)
            )}
            {opening && <Spinner color="brand.500" display="block" mx="auto" mt={3} />}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
}
