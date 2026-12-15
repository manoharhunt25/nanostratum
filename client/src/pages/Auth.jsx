import { useState } from "react";
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Heading,
  Input,
  InputGroup,
  InputRightElement,
  Select,
  SimpleGrid,
  Stack,
  Text,
  useToast,
} from "@chakra-ui/react";
import { Link as RouterLink, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppProvider";
import { api, errorMessage } from "../lib/api";
import { ROLE_LABELS } from "../lib/format";
import Logo from "../components/Logo";

function AuthShell({ title, children, footer }) {
  return (
    <Flex minH="calc(100vh - 68px)" bg="black" position="relative" overflow="hidden" align="center" justify="center" px={4} py={12}>
      <Box position="absolute" bottom="0" left="50%" transform="translateX(-50%)" w="140%" h="45%" bg="brand.500" clipPath="polygon(50% 0, 100% 100%, 0 100%)" aria-hidden="true" />
      <Box position="relative" bg="white" w="100%" maxW="460px" borderRadius="xl" overflow="hidden" boxShadow="0 24px 60px rgba(0,0,0,0.45)">
        <Box h="8px" bg="brand.500" />
        <Box px={{ base: 6, md: 8 }} pt={7} pb={8}>
          <Flex justify="center" mb={2}>
            <Logo size={36} color="black" />
          </Flex>
          <Text textAlign="center" fontFamily="heading" fontWeight="700" letterSpacing="0.25em" fontSize="xs" color="ink.500" mb={5}>
            3D PRINTED CONSTRUCTION MARKETPLACE
          </Text>
          <Heading as="h1" fontSize="2xl" textTransform="uppercase" mb={5}>
            {title}
          </Heading>
          {children}
          <Text mt={5} fontSize="sm" textAlign="center" color="ink.600">
            {footer}
          </Text>
        </Box>
      </Box>
    </Flex>
  );
}

function PasswordInput({ value, onChange, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <InputGroup>
      <Input type={show ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} pr="4.5rem" />
      <InputRightElement width="4.5rem">
        <Button h="1.75rem" size="sm" onClick={() => setShow((s) => !s)}>
          {show ? "Hide" : "Show"}
        </Button>
      </InputRightElement>
    </InputGroup>
  );
}

// After signing in, go back to where the visitor came from
const useAfterAuth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state && location.state.from) || "/";
  return () => navigate(from, { replace: true });
};

export function Login() {
  const { user, setUser } = useApp();
  const toast = useToast();
  const done = useAfterAuth();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/api/user/login", { email, password });
      setUser(data);
      done();
    } catch (error) {
      toast({ title: "Couldn't log in", description: errorMessage(error), status: "error", position: "top" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Log in"
      footer={
        <>
          New here?{" "}
          <Text as={RouterLink} to="/register" state={location.state} fontWeight="700" textDecoration="underline">
            Create an account
          </Text>
        </>
      }
    >
      <Stack as="form" spacing={4} onSubmit={submit}>
        <FormControl isRequired>
          <FormLabel>Email</FormLabel>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </FormControl>
        <FormControl isRequired>
          <FormLabel>Password</FormLabel>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </FormControl>
        <Button type="submit" variant="brand" size="lg" isLoading={busy}>
          Log in
        </Button>
      </Stack>
    </AuthShell>
  );
}

export function Register() {
  const { user, setUser } = useApp();
  const toast = useToast();
  const done = useAfterAuth();
  const location = useLocation();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", role: "customer", company: "", location: "" });
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const needsCompany = ["architect", "contractor", "supplier", "dealer"].includes(form.role);

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      return toast({ title: "Passwords don't match", status: "warning", position: "top" });
    }
    setBusy(true);
    try {
      const { confirm, ...body } = form;
      const { data } = await api.post("/api/user", body);
      setUser(data);
      toast({ title: `Welcome, ${data.name.split(" ")[0]}!`, status: "success", position: "top" });
      done();
    } catch (error) {
      toast({ title: "Couldn't create the account", description: errorMessage(error), status: "error", position: "top" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create an account"
      footer={
        <>
          Already have one?{" "}
          <Text as={RouterLink} to="/login" state={location.state} fontWeight="700" textDecoration="underline">
            Log in
          </Text>
        </>
      }
    >
      <Stack as="form" spacing={4} onSubmit={submit}>
        <FormControl isRequired>
          <FormLabel>I am a…</FormLabel>
          <Select value={form.role} onChange={set("role")}>
            {Object.entries(ROLE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </Select>
          <FormHelperText>
            {form.role === "architect"
              ? "Architects can publish and sell designs."
              : form.role === "customer"
              ? "Buy designs and hire builders."
              : "You'll be listed in the Builders & Suppliers directory."}
          </FormHelperText>
        </FormControl>
        <FormControl isRequired>
          <FormLabel>Full name</FormLabel>
          <Input value={form.name} onChange={set("name")} autoComplete="name" />
        </FormControl>
        <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
          <FormControl isRequired={needsCompany}>
            <FormLabel>Company</FormLabel>
            <Input value={form.company} onChange={set("company")} autoComplete="organization" />
          </FormControl>
          <FormControl>
            <FormLabel>Location</FormLabel>
            <Input value={form.location} onChange={set("location")} placeholder="City, State" />
          </FormControl>
        </SimpleGrid>
        <FormControl isRequired>
          <FormLabel>Email</FormLabel>
          <Input type="email" value={form.email} onChange={set("email")} autoComplete="email" />
        </FormControl>
        <FormControl isRequired>
          <FormLabel>Password</FormLabel>
          <PasswordInput value={form.password} onChange={set("password")} autoComplete="new-password" />
          <FormHelperText>At least 8 characters.</FormHelperText>
        </FormControl>
        <FormControl isRequired>
          <FormLabel>Confirm password</FormLabel>
          <PasswordInput value={form.confirm} onChange={set("confirm")} autoComplete="new-password" />
        </FormControl>
        <Button type="submit" variant="brand" size="lg" isLoading={busy}>
          Create account
        </Button>
      </Stack>
    </AuthShell>
  );
}
