import { ImageResponse } from "next/og";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          fontSize: 14,
          background: "#17253A",
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#C7A96B",
          borderRadius: "50%",
          border: "1.5px solid #C7A96B",
          fontFamily: "serif",
          fontWeight: 600,
          letterSpacing: -0.5,
        }}
      >
        K&A
      </div>
    ),
    {
      ...size,
    }
  );
}