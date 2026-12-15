import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ChakraProvider } from "@chakra-ui/react";
import App from "./App";
import AppProvider from "./context/AppProvider";
import theme from "./theme";

// No server in tests: every GET returns an empty list
vi.mock("./lib/api", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    api: { get: vi.fn(() => Promise.resolve({ data: [] })), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  };
});

const renderAt = (path) =>
  render(
    <ChakraProvider theme={theme}>
      <MemoryRouter initialEntries={[path]}>
        <AppProvider>
          <App />
        </AppProvider>
      </MemoryRouter>
    </ChakraProvider>
  );

beforeEach(() => localStorage.clear());

test("home page shows the hero and calls to action", async () => {
  renderAt("/");
  expect(await screen.findByText(/designs ready/i)).toBeInTheDocument();
  // Hero and footer both link to the library
  const links = screen.getAllByRole("link", { name: /browse designs/i });
  expect(links.length).toBeGreaterThan(0);
  links.forEach((l) => expect(l).toHaveAttribute("href", "/designs"));
});

test("design library shows an empty state when nothing matches", async () => {
  renderAt("/designs");
  expect(await screen.findByText(/no designs match/i)).toBeInTheDocument();
});

test("signed-out visitors are sent to log in from protected pages", async () => {
  renderAt("/orders");
  expect(await screen.findByRole("heading", { name: /log in/i })).toBeInTheDocument();
});

test("architect dashboard is hidden from customers", async () => {
  localStorage.setItem("userInfo", JSON.stringify({ _id: "u1", name: "Sam", role: "customer", token: "t" }));
  renderAt("/dashboard");
  expect(await screen.findByText(/designs ready/i)).toBeInTheDocument();
});

test("after login the cart drops the user's own designs and ones they already own", async () => {
  const { api } = await import("./lib/api");
  api.get.mockImplementation((url) => Promise.resolve({ data: url === "/api/orders/owned" ? ["d2"] : [] }));
  localStorage.setItem("userInfo", JSON.stringify({ _id: "u1", name: "Maya", role: "architect", token: "t" }));
  const item = (id, title, architectId) => ({ _id: id, title, price: 100, architectId, architectName: "Studio", customization: "" });
  localStorage.setItem(
    "cart",
    JSON.stringify([item("d1", "My Kiosk", "u1"), item("d2", "Bought Shelter", "u2"), item("d3", "Garden Wall", "u2")])
  );

  renderAt("/cart");

  expect(await screen.findByText(/it's your own design/)).toBeInTheDocument();
  expect(await screen.findByText(/you already own it/)).toBeInTheDocument();
  expect(screen.getAllByText("Garden Wall").length).toBeGreaterThan(0);
  expect(screen.queryByRole("link", { name: "My Kiosk" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Bought Shelter" })).not.toBeInTheDocument();
  api.get.mockImplementation(() => Promise.resolve({ data: [] }));
});

test("build planner shows the estimate and nearby builders", async () => {
  const { api } = await import("./lib/api");
  const design = { _id: "d9", title: "Test Home", category: "residential", price: 1000, specs: { areaSqFt: 500, stories: 1 }, images: [], files: [], customizable: [], tags: [] };
  const options = {
    mixes: [{ key: "standard", label: "Standard printable mix", cost: 260, co2: 300, note: "" }],
    addOns: [{ key: "solar", label: "Rooftop solar array (5 kW)", cost: 11500 }],
    components: {},
    rates: { machine: 95, crew: 120, finishing: 14 },
    states: [{ code: "IL", name: "Illinois" }],
    defaults: { mix: "standard", addOns: [], windows: 4, doors: 1 },
  };
  const plan = {
    selections: options.defaults,
    lines: [{ group: "Licence", item: "Design licence: Test Home", qty: 1, unit: "licence", unitCost: 1000, total: 1000 }],
    total: 1000,
    costPerSqFt: 2,
    concreteCubicYards: 10,
    printHours: 20,
    printDays: 2,
    co2Tonnes: 3,
    site: null,
    siteName: null,
    providers: { contractor: [{ _id: "p1", name: "Jo Lee", company: "Midwest Print Builders", role: "contractor", location: "Peoria, IL", miles: null }], supplier: [], dealer: [] },
  };
  api.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith("/plan") ? options : url === "/api/designs/d9" ? design : [] }));
  api.post.mockImplementation(() => Promise.resolve({ data: plan }));

  renderAt("/designs/d9/plan");

  expect(await screen.findByRole("heading", { name: /plan a build/i })).toBeInTheDocument();
  expect(await screen.findByText("Midwest Print Builders")).toBeInTheDocument();
  expect(screen.getByText("Design licence: Test Home")).toBeInTheDocument();
  expect(screen.getByText(/rooftop solar array/i)).toBeInTheDocument();
  api.get.mockImplementation(() => Promise.resolve({ data: [] }));
  api.post.mockReset();
});
