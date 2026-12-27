import React from 'react';
import { Asset } from 'expo-asset';

const src = Asset.fromModule(require('./hero.mp4')).uri;
const poster = Asset.fromModule(require('./hero-poster.jpg')).uri;

export default function HeroVideo() {
  return (
    <video
      src={src}
      poster={poster}
      autoPlay
      muted
      loop
      playsInline
      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }}
    />
  );
}