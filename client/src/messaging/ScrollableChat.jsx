import React from "react";
import ScrollableFeed from "react-scrollable-feed";
import {
  isLastMessage,
  isSameSender,
  isSameSenderMargin,
  isSameUser,
} from "./ChatLogics";
import { ChatState } from "./ChatProvider";
import { Avatar, Box, Flex, Image, Text, Tooltip } from "@chakra-ui/react";
import { Link as RouterLink } from "react-router-dom";
import { assetUrl } from "../config";
import { money } from "../lib/format";

// A marketplace design attached to a message: thumbnail, title and price
function DesignAttachment({ design }) {
  return (
    <Flex
      as={RouterLink}
      to={`/designs/${design._id}`}
      display="flex"
      gap={2}
      align="center"
      bg="white"
      color="black"
      borderRadius="md"
      border="1px solid"
      borderColor="ink.200"
      p={1.5}
      mb={1.5}
      _hover={{ borderColor: "black" }}
    >
      <Image src={assetUrl(design.images && design.images[0])} alt="" w="64px" h="40px" objectFit="cover" borderRadius="sm" fallbackSrc="/brand/nanostratum-icon.svg" />
      <Box minW={0}>
        <Text as="span" display="block" fontWeight="700" fontSize="sm" noOfLines={1}>
          {design.title}
        </Text>
        <Text as="span" display="block" fontSize="xs" color="ink.500">
          Design · {money(design.price)}
        </Text>
      </Box>
    </Flex>
  );
}

const formatTime = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

const ScrollableChat = ({ messages }) => {
  const { user } = ChatState();

  return (
    <ScrollableFeed>
      {messages &&
        messages.map((m, i) => (
          <div style={{ display: "flex" }} key={m._id}>
            {(isSameSender(messages, m, i, user._id) ||
              isLastMessage(messages, i, user._id)) && (
              <Tooltip label={m.sender.name} placement="bottom-start" hasArrow>
                <Avatar
                  mt="7px"
                  mr={1}
                  size="sm"
                  cursor="pointer"
                  name={m.sender.name}
                  src={m.sender.pic}
                  bg="black"
                  color="brand.500"
                  alignSelf="flex-end"
                />
              </Tooltip>
            )}
            {(() => {
              const mine = m.sender._id === user._id;
              const showName =
                !mine && m.chat?.isGroupChat && !isSameUser(messages, m, i);
              return (
                <Box
                  as="span"
                  bg={mine ? "brand.500" : "white"}
                  color="black"
                  border="1px solid"
                  borderColor={mine ? "brand.500" : "ink.100"}
                  boxShadow="0 1px 2px rgba(0,0,0,0.06)"
                  borderRadius="16px"
                  borderBottomRightRadius={mine ? "4px" : "16px"}
                  borderBottomLeftRadius={mine ? "16px" : "4px"}
                  px={3.5}
                  py={2}
                  maxW={{ base: "80%", md: "65%" }}
                  wordBreak="break-word"
                  ml={isSameSenderMargin(messages, m, i, user._id)}
                  mt={isSameUser(messages, m, i, user._id) ? "3px" : "10px"}
                >
                  {showName && (
                    <Text
                      as="span"
                      display="block"
                      fontSize="xs"
                      fontWeight="700"
                      color="ink.600"
                      mb={0.5}
                    >
                      {m.sender.name}
                    </Text>
                  )}
                  {m.design && m.design._id && <DesignAttachment design={m.design} />}
                  {m.content}
                  <Text
                    as="span"
                    display="block"
                    textAlign="right"
                    fontSize="2xs"
                    color={mine ? "ink.700" : "ink.400"}
                    mt={0.5}
                  >
                    {formatTime(m.createdAt)}
                  </Text>
                </Box>
              );
            })()}
          </div>
        ))}
    </ScrollableFeed>
  );
};

export default ScrollableChat;
