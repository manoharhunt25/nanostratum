import { createIcon } from "@chakra-ui/react";

export const CartIcon = createIcon({
  displayName: "CartIcon",
  viewBox: "0 0 24 24",
  path: (
    <path
      fill="currentColor"
      d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7.2 14h9.9a2 2 0 0 0 1.8-1.1L22 6H5.2L4.3 4H1v2h2l3.6 7.6L5.2 16A2 2 0 0 0 7 19h12v-2H7.4l.9-1.6-.1-.4Z"
    />
  ),
});

export const DownloadIcon = createIcon({
  displayName: "DownloadIcon",
  viewBox: "0 0 24 24",
  path: <path fill="currentColor" d="M5 20h14v-2H5v2Zm7-18-1.4 1.4L11 3.8V16h2V3.8l.4-.4L12 2Zm0 14 6-6-1.4-1.4L13 12.2V2h-2v10.2L7.4 8.6 6 10l6 6Z" />,
});

export const LayersIcon = createIcon({
  displayName: "LayersIcon",
  viewBox: "0 0 24 24",
  path: <path fill="currentColor" d="m12 16.5-9-5L12 6.5l9 5-9 5Zm0 2.3 7.4-4.1L21 15.5l-9 5-9-5 1.6-.8 7.4 4.1ZM12 2 3 7l9 5 9-5-9-5Z" />,
});
