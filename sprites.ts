import { Graphics } from 'pixi.js'

export function drawBullet() {
  return new Graphics()
    .ellipse(-5, 0, 14, 8).fill({ color: 0xff9d21, alpha: 0.35 })
    .circle(0, 0, 6).fill(0xffb52e)
    .circle(0, 0, 4).fill(0xfff9c5)
}

export function drawGem() {
  return new Graphics()
    .circle(0, 0, 11).fill({ color: 0x40f7cc, alpha: 0.13 })
    .poly([0, -8, 6, 0, 0, 8, -6, 0]).fill(0x1de1ad)
    .poly([0, -8, 0, 2, -6, 0]).fill(0xb0ffef)
}

export function drawPlayer() {
  return new Graphics()
    .ellipse(0, 24, 23, 7).fill(0x10182e)
    .roundRect(-14, 13, 11, 13, 4).roundRect(3, 13, 11, 13, 4).fill(0x0b1329)
    .roundRect(-16, -2, 32, 23, 7).fill(0x3981ed).stroke({ width: 3, color: 0x0b1329 })
    .circle(-17, 10, 6).circle(17, 10, 6).fill(0xffc285)
    .poly([-8, 6, -33, 15, -27, 4, -33, -2, -9, -3]).fill(0xe83d51)
    .roundRect(-16, 0, 32, 10, 5).fill(0xff614b)
    .circle(0, 8, 4).fill(0xffd154)
    .roundRect(-21, -31, 42, 36, 15).fill(0x488fff).stroke({ width: 3, color: 0x0b1329 })
    .roundRect(-16, -19, 32, 20, 9).fill(0x112041)
    .roundRect(-9, -14, 5, 10, 2).roundRect(4, -14, 5, 10, 2).fill(0xffeb91)
    .roundRect(-11, -27, 15, 4, 2).fill(0x91ddff)
}

export function drawEnemy() {
  return new Graphics()
    .ellipse(0, 14, 18, 6).fill(0x10182e)
    .roundRect(-17, -15, 34, 31, 13).fill(0xbd2c55).stroke({ width: 2, color: 0x310f2d })
    .roundRect(-16, -15, 32, 26, 12).fill(0xff5364)
    .ellipse(-7, -9, 5, 2.5).fill(0xff9a90)
    .poly([-11, -4, -3, 0, -3, 5, -10, 4]).fill(0x390f30)
    .poly([11, -4, 3, 0, 3, 5, 10, 4]).fill(0x390f30)
}
