import { ImageResponse } from 'next/og';

export const size = {
  width: 180,
  height: 180,
};

export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#151922',
          borderRadius: '32px',
        }}
      >
        <div
          style={{
            width: '122px',
            height: '122px',
            borderRadius: '9999px',
            backgroundColor: '#A31632',
            border: '4px solid #FAFBFD',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#FAFBFD',
            fontSize: '58px',
            fontWeight: 800,
            letterSpacing: '-0.04em',
            fontFamily: 'sans-serif',
          }}
        >
          GS
        </div>
      </div>
    ),
    { ...size }
  );
}
