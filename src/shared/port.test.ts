import test from 'node:test'
import assert from 'node:assert/strict'

import { DEFAULT_PORT, MAX_PORT, MIN_PORT, resolvePort } from './port'

test('範圍內的整數原樣回傳', () => {
  assert.equal(resolvePort(3000), 3000)
  assert.equal(resolvePort(MIN_PORT), MIN_PORT)
  assert.equal(resolvePort(MAX_PORT), MAX_PORT)
})

test('缺值回傳預設值', () => {
  assert.equal(resolvePort(undefined), DEFAULT_PORT)
  assert.equal(resolvePort(null), DEFAULT_PORT)
})

test('0 回傳預設值 —— 改成 ?? 會讓 0 漏到 socket 監聽變成隨機 port', () => {
  assert.equal(resolvePort(0), DEFAULT_PORT)
})

test('超出範圍回傳預設值', () => {
  assert.equal(resolvePort(-1), DEFAULT_PORT)
  assert.equal(resolvePort(MIN_PORT - 1), DEFAULT_PORT)
  assert.equal(resolvePort(MAX_PORT + 1), DEFAULT_PORT)
  assert.equal(resolvePort(70000), DEFAULT_PORT)
})

test('非整數回傳預設值', () => {
  assert.equal(resolvePort(8000.5), DEFAULT_PORT)
  assert.equal(resolvePort(Infinity), DEFAULT_PORT)
})

test('非數字型別回傳預設值', () => {
  assert.equal(resolvePort(NaN), DEFAULT_PORT)
  assert.equal(resolvePort('8080'), DEFAULT_PORT)
  assert.equal(resolvePort({}), DEFAULT_PORT)
  assert.equal(resolvePort([]), DEFAULT_PORT)
  assert.equal(resolvePort(true), DEFAULT_PORT)
})

test('預設值本身是有效 port', () => {
  assert.equal(resolvePort(DEFAULT_PORT), DEFAULT_PORT)
})
