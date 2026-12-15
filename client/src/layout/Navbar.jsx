import {
  Avatar,
  Badge,
  Box,
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  HStack,
  IconButton,
  Menu,
  MenuButton,
  MenuDivider,
  MenuItem,
  MenuList,
  Stack,
  Text,
  useDisclosure,
} from "@chakra-ui/react";
import { ChatIcon, ChevronDownIcon, HamburgerIcon } from "@chakra-ui/icons";
import { Link as RouterLink, NavLink, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppProvider";
import { CartIcon } from "../components/Icons";
import { ROLE_LABELS } from "../lib/format";
import Logo from "../components/Logo";

const navLinks = (user) => [
  { to: "/designs", label: "Designs" },
  { to: "/providers", label: "Builders & Suppliers" },
  ...(user && user.role === "architect" ? [{ to: "/dashboard", label: "Architect Dashboard" }] : []),
];

function NavItem({ to, label, onClick }) {
  return (
    <Box
      as={NavLink}
      to={to}
      onClick={onClick}
      px={3}
      py={2}
      fontWeight="700"
      fontSize="sm"
      textTransform="uppercase"
      letterSpacing="0.06em"
      color="ink.200"
      borderBottom="3px solid transparent"
      _hover={{ color: "white" }}
      sx={{ "&.active": { color: "brand.500", borderColor: "brand.500" } }}
    >
      {label}
    </Box>
  );
}

function CountBadge({ count }) {
  if (!count) return null;
  return (
    <Badge position="absolute" top="2px" right="2px" bg="brand.500" color="black" borderRadius="full" fontSize="0.65rem" minW="18px" textAlign="center">
      {count}
    </Badge>
  );
}

export default function Navbar() {
  const { user, logout, cart, notification } = useApp();
  const navigate = useNavigate();
  const menu = useDisclosure();
  const links = navLinks(user);

  const onLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <Box as="header" position="sticky" top={0} zIndex="sticky" bg="black" color="white" borderBottom="4px solid" borderColor="brand.500">
      <Flex h="64px" maxW="1280px" mx="auto" px={{ base: 3, md: 5 }} align="center" gap={4}>
        <IconButton
          display={{ base: "inline-flex", lg: "none" }}
          icon={<HamburgerIcon />}
          aria-label="Open menu"
          variant="ghost"
          color="white"
          _hover={{ bg: "ink.700" }}
          onClick={menu.onOpen}
        />
        <Flex as={RouterLink} to="/" align="center" gap={3} flexShrink={0} aria-label="Nanostratum home">
          <Logo size={34} nameDisplay={{ base: "none", sm: "block" }} />
        </Flex>

        <HStack spacing={1} ml={4} display={{ base: "none", lg: "flex" }}>
          {links.map((l) => (
            <NavItem key={l.to} {...l} />
          ))}
        </HStack>

        <HStack spacing={1} ml="auto">
          {user && (
            <IconButton
              as={RouterLink}
              to="/messages"
              aria-label={notification.length ? `Messages, ${notification.length} unread` : "Messages"}
              icon={<><ChatIcon fontSize="lg" /><CountBadge count={notification.length} /></>}
              variant="ghost"
              color="brand.500"
              position="relative"
              _hover={{ bg: "ink.700" }}
            />
          )}
          <IconButton
            as={RouterLink}
            to="/cart"
            aria-label={`Cart, ${cart.length} ${cart.length === 1 ? "item" : "items"}`}
            icon={<><CartIcon fontSize="xl" /><CountBadge count={cart.length} /></>}
            variant="ghost"
            color="brand.500"
            position="relative"
            _hover={{ bg: "ink.700" }}
          />
          {user ? (
            <Menu>
              <MenuButton as={Button} variant="ghost" px={2} _hover={{ bg: "ink.700" }} _active={{ bg: "ink.700" }} rightIcon={<ChevronDownIcon color="white" />} aria-label="Profile menu">
                <Avatar size="sm" bg="brand.500" color="black" name={user.name} src={user.pic} />
              </MenuButton>
              <MenuList color="black">
                <Box px={3} py={2}>
                  <Text fontWeight="700">{user.name}</Text>
                  <Text fontSize="xs" color="ink.500">{ROLE_LABELS[user.role]}{user.company ? ` · ${user.company}` : ""}</Text>
                </Box>
                <MenuDivider />
                {user.role === "architect" && <MenuItem as={RouterLink} to="/dashboard">Architect dashboard</MenuItem>}
                <MenuItem as={RouterLink} to="/orders">My orders</MenuItem>
                <MenuItem as={RouterLink} to="/messages">Messages</MenuItem>
                <MenuItem as={RouterLink} to="/profile">Profile</MenuItem>
                <MenuDivider />
                <MenuItem onClick={onLogout}>Logout</MenuItem>
              </MenuList>
            </Menu>
          ) : (
            <HStack spacing={2} pl={2}>
              <Button as={RouterLink} to="/login" variant="ghost" color="white" _hover={{ bg: "ink.700" }} size="sm">
                Log in
              </Button>
              <Button as={RouterLink} to="/register" variant="brand" size="sm" display={{ base: "none", sm: "inline-flex" }}>
                Join
              </Button>
            </HStack>
          )}
        </HStack>
      </Flex>

      <Drawer placement="left" isOpen={menu.isOpen} onClose={menu.onClose}>
        <DrawerOverlay />
        <DrawerContent bg="black" color="white">
          <DrawerCloseButton />
          <DrawerHeader borderBottom="4px solid" borderColor="brand.500" fontFamily="heading" textTransform="uppercase">
            Menu
          </DrawerHeader>
          <DrawerBody>
            <Stack spacing={1} pt={2}>
              <NavItem to="/" label="Home" onClick={menu.onClose} />
              {links.map((l) => (
                <NavItem key={l.to} {...l} onClick={menu.onClose} />
              ))}
              <NavItem to="/cart" label={`Cart (${cart.length})`} onClick={menu.onClose} />
              {user ? (
                <>
                  <NavItem to="/messages" label="Messages" onClick={menu.onClose} />
                  <NavItem to="/orders" label="My orders" onClick={menu.onClose} />
                  <NavItem to="/profile" label="Profile" onClick={menu.onClose} />
                </>
              ) : (
                <>
                  <NavItem to="/login" label="Log in" onClick={menu.onClose} />
                  <NavItem to="/register" label="Join" onClick={menu.onClose} />
                </>
              )}
            </Stack>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </Box>
  );
}
