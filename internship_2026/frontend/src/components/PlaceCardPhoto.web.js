import React from 'react';
import { kitTheme } from '../utils/kitTheme';

class Boundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e) { console.warn('[places] card photo element failed:', e); }
  render() { return this.state.failed ? null : this.props.children; }
}


const ZOOM = 1.7;

export default function PlaceCardPhoto({ placeId, size = 76 }) {
  if (!placeId) return null;
  return (
    <Boundary key={placeId}>
      <div style={{ position: 'absolute', inset: 0, width: size, height: size, overflow: 'hidden', pointerEvents: 'none' }}>
        <div style={{ width: size, height: size, transform: 'scale(' + ZOOM + ')', transformOrigin: '50% 0%' }}>
        <gmp-place-details-compact
          style={{
            ...kitTheme,
            '--gmp-mat-color-surface': 'transparent',
            display: 'block', width: size, height: size, border: 'none', borderRadius: 0,
          }}
        >
          <gmp-place-details-place-request place={placeId}></gmp-place-details-place-request>
          {/* content elements go directly inside (gmp-place-content-config is deprecated) */}
          <gmp-place-media preferred-size="small"></gmp-place-media>
        </gmp-place-details-compact>
        </div>
      </div>
    </Boundary>
  );
}