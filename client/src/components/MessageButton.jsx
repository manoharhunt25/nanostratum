import { useState } from "react";
import {
  Button,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
  Textarea,
  useDisclosure,
  useToast,
} from "@chakra-ui/react";
import { ChatIcon } from "@chakra-ui/icons";
import { useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppProvider";
import { api, errorMessage } from "../lib/api";

// Opens (or creates) a one-to-one chat with `recipient`. With a design, the
// person first writes a message, which is sent with the design attached.
export default function MessageButton({ recipient, design, defaultText = "", children, ...buttonProps }) {
  const { user, setSelectedChat } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const modal = useDisclosure();
  const [text, setText] = useState(defaultText);
  const [busy, setBusy] = useState(false);

  const isSelf = user && recipient && user._id === recipient._id;

  const openChat = async (firstMessage) => {
    setBusy(true);
    try {
      const { data: chat } = await api.post("/api/chat", { userId: recipient._id });
      if (firstMessage) {
        await api.post("/api/message", { chatId: chat._id, content: firstMessage, designId: design && design._id });
      }
      setSelectedChat(chat);
      navigate("/messages");
    } catch (error) {
      toast({ title: "Couldn't open the chat", description: errorMessage(error), status: "error", position: "top" });
    } finally {
      setBusy(false);
    }
  };

  const onClick = () => {
    if (!user) return navigate("/login", { state: { from: location.pathname } });
    if (design) {
      // Start from the latest suggested text (it can change after mounting)
      setText(defaultText);
      return modal.onOpen();
    }
    openChat();
  };

  if (isSelf) return null;

  return (
    <>
      <Button leftIcon={<ChatIcon />} onClick={onClick} isLoading={busy && !modal.isOpen} {...buttonProps}>
        {children || `Message ${recipient.name.split(" ")[0]}`}
      </Button>
      {design && (
        <Modal isOpen={modal.isOpen} onClose={modal.onClose} isCentered>
          <ModalOverlay bg="blackAlpha.700" />
          <ModalContent mx={3}>
            <ModalHeader fontSize="xl">Message {recipient.name}</ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <Text fontSize="sm" color="ink.500" mb={2}>
                About: <b>{design.title}</b>. The design is attached to your message.
              </Text>
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={5}
                maxLength={2000}
                autoFocus
                // Put the cursor after the suggested greeting, ready to type
                onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
                aria-label="Your message"
              />
            </ModalBody>
            <ModalFooter gap={2}>
              <Button variant="ghost" onClick={modal.onClose}>
                Cancel
              </Button>
              <Button variant="brand" isLoading={busy} isDisabled={!text.trim()} onClick={() => openChat(text.trim())}>
                Send message
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </>
  );
}
