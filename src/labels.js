import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three'

export function makeLabel(text, width = 2.2) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.font = '500 54px Georgia, Palatino, serif'
  ctx.fillStyle = '#ecc472'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width / 2, canvas.height / 2)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  const sprite = new Sprite(
    new SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    }),
  )
  sprite.scale.set(width, width * 0.25, 1)
  sprite.position.y = 0.2
  return sprite
}
