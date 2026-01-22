import type { NextConfig } from "next";

const nextConfig = {
  // other configurations...
  // devIndicators: {
  //   // Setting to false hides the indicator, but errors will still be surfaced.
  //   position: 'bottom-left', // You can also customize position if you want to keep it but move it
  //   appIsrStatus: false, // This is deprecated in newer versions and can be ignored/removed
  //   // The primary setting to remove the button itself is the overall `devIndicators` config below
  // },
  devIndicators: false, // This is the option that completely hides the icon/button
};

export default nextConfig;
