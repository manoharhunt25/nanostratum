// The messaging components read shared state through ChatState(); in the
// marketplace that state lives in the app-wide provider.
export { useApp as ChatState } from "../context/AppProvider";
