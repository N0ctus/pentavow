import React from 'react';

interface ModalSceneBackdropProps {
  image: string;
  opacityClass?: string;
}

/**
 * Shared atmospheric scene background for PNG-rich UI panels and modals.
 * Keeps transparent weapon, material, prop, and sprite PNGs sharp and readable.
 */
export const ModalSceneBackdrop: React.FC<ModalSceneBackdropProps> = ({
  image,
  opacityClass = 'opacity-35',
}) => (
  <div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0">
    <div
      className={`pixel-art absolute inset-0 bg-cover bg-center ${opacityClass}`}
      style={{ backgroundImage: `url('${image}')`, imageRendering: 'pixelated' }}
    />
    <div
      className="absolute inset-0"
      style={{
        background:
          'linear-gradient(180deg, rgba(2,6,23,0.72) 0%, rgba(15,23,42,0.58) 50%, rgba(2,6,23,0.88) 100%)',
      }}
    />
  </div>
);
