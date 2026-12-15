import { useEffect } from "react";
import { Box, Flex } from "@chakra-ui/react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import NotificationListener from "../messaging/NotificationListener";

export default function Layout({ fullHeight = false }) {
  // Start every new page at the top (filters only change the query string, so they keep the position)
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <Flex direction="column" minH="100vh" bg="ink.50">
      <NotificationListener />
      <Navbar />
      <Box as="main" flex="1" minH={0}>
        <Outlet />
      </Box>
      {!fullHeight && <Footer />}
    </Flex>
  );
}
