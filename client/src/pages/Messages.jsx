import { useEffect, useState } from "react";
import { Flex } from "@chakra-ui/react";
import MyChats from "../messaging/MyChats";
import Chatbox from "../messaging/ChatBox";
import { useApp } from "../context/AppProvider";

export default function Messages() {
  const [fetchAgain, setFetchAgain] = useState(false);
  const { selectedChat, setNotification } = useApp();

  // Opening a chat marks its notifications as read
  useEffect(() => {
    if (!selectedChat) return;
    setNotification((prev) => prev.filter((n) => n.chat && n.chat._id !== selectedChat._id));
  }, [selectedChat, setNotification]);

  return (
    <Flex maxW="1280px" mx="auto" h="calc(100vh - 68px)" p={{ base: 2, md: 4 }} gap={{ base: 0, md: 4 }}>
      <MyChats fetchAgain={fetchAgain} />
      <Chatbox fetchAgain={fetchAgain} setFetchAgain={setFetchAgain} />
    </Flex>
  );
}
