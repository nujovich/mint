import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { convertTokensToDTCG, serializeDTCG } from '../dtcg-exporter.mjs'
import { validateDTCG } from '../dtcg-validator.mjs'

const FIXTURE_DIR = resolve(import.meta.dirname, '../../examples/frankenstein')

function readJson(filename) {
  return JSON.parse(readFileSync(resolve(FIXTURE_DIR, filename), 'utf8'))
}

describe('DTCG Exporter', () => {
  describe('convertTokensToDTCG', () => {
    it('produces valid DTCG v1 output from the frankenstein fixture', () => {
      const tokens = readJson('mint-ds.tokens.json')
      const dtcg = convertTokensToDTCG(tokens)
      const result = validateDTCG(dtcg)
      expect(result.hasErrors).toBe(false)
    })

    it('produces output that matches the golden fixture exactly', () => {
      const tokens = readJson('mint-ds.tokens.json')
      const dtcg = convertTokensToDTCG(tokens)
      const output = serializeDTCG(dtcg)
      const expected = readFileSync(
        resolve(FIXTURE_DIR, 'mint-ds.tokens.dtcg.json'),
        'utf8'
      )
      expect(output).toBe(expected.trimEnd())
    })

    it('maps colors with inherited $type: color', () => {
      const tokens = readJson('mint-ds.tokens.json')
      const dtcg = convertTokensToDTCG(tokens)
      expect(dtcg.color.$type).toBe('color')
      expect(dtcg.color.primary['500'].$value).toBe('#1976d2')
    })

    it('maps spacing to DTCG dimensions', () => {
      const tokens = readJson('mint-ds.tokens.json')
      const dtcg = convertTokensToDTCG(tokens)
      expect(dtcg.spacing.$type).toBe('dimension')
      expect(dtcg.spacing['1'].$value).toEqual({ value: 4, unit: 'px' })
      expect(dtcg.spacing['2'].$value).toEqual({ value: 8, unit: 'px' })
    })

    it('maps border radius to DTCG dimensions', () => {
      const tokens = readJson('mint-ds.tokens.json')
      const dtcg = convertTokensToDTCG(tokens)
      expect(dtcg['border-radius'].$type).toBe('dimension')
      expect(dtcg['border-radius'].sm.$value).toEqual({ value: 4, unit: 'px' })
    })

    it('parses box-shadow into DTCG shadow array', () => {
      const tokens = readJson('mint-ds.tokens.json')
      const dtcg = convertTokensToDTCG(tokens)
      expect(dtcg.shadow.$type).toBe('shadow')
      expect(dtcg.shadow.sm.$value).toHaveLength(1)
      expect(dtcg.shadow.sm.$value[0].offsetX).toEqual({ value: 0, unit: 'px' })
      expect(dtcg.shadow.sm.$value[0].offsetY).toEqual({ value: 2, unit: 'px' })
      expect(dtcg.shadow.sm.$value[0].blur).toEqual({ value: 4, unit: 'px' })
      expect(dtcg.shadow.sm.$value[0].color).toBe('#0000001a')
    })

    it('maps font families to DTCG fontFamily group', () => {
      const tokens = readJson('mint-ds.tokens.json')
      const dtcg = convertTokensToDTCG(tokens)
      expect(dtcg.typography['font-family'].$type).toBe('fontFamily')
      expect(dtcg.typography['font-family'].body.$value).toBe('Helvetica Neue')
    })

    it('maps font weights to DTCG fontWeight group', () => {
      const tokens = readJson('mint-ds.tokens.json')
      const dtcg = convertTokensToDTCG(tokens)
      expect(dtcg.typography['font-weight'].$type).toBe('fontWeight')
      expect(dtcg.typography['font-weight'].bold.$value).toBe(700)
    })

    it('maps font sizes to a DTCG dimension group', () => {
      const dtcg = convertTokensToDTCG({
        typography: { fontSizes: { base: '16px', large: '24px' } },
      })
      expect(dtcg.typography['font-size'].$type).toBe('dimension')
      expect(dtcg.typography['font-size'].base.$value).toEqual({
        value: 16,
        unit: 'px',
      })
      expect(dtcg.typography['font-size'].large.$value).toEqual({
        value: 24,
        unit: 'px',
      })
    })

    it('maps line heights, unitless as number and string as dimension', () => {
      const dtcg = convertTokensToDTCG({
        typography: { lineHeights: { tight: 1.2, loose: '24px' } },
      })
      expect(dtcg.typography['line-height'].tight).toEqual({
        $type: 'number',
        $value: 1.2,
      })
      expect(dtcg.typography['line-height'].loose).toEqual({
        $type: 'dimension',
        $value: { value: 24, unit: 'px' },
      })
    })

    it('maps durations to a DTCG duration group', () => {
      const dtcg = convertTokensToDTCG({
        typography: { motion: { durations: { fast: '150ms', slow: '1s' } } },
      })
      expect(dtcg.duration.$type).toBe('duration')
      expect(dtcg.duration.fast.$value).toBe('150ms')
      expect(dtcg.duration.slow.$value).toBe('1s')
    })

    it('maps cubic-bezier and keyword easings to cubicBezier arrays', () => {
      const dtcg = convertTokensToDTCG({
        typography: {
          motion: {
            easings: {
              standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
              linear: 'linear',
            },
          },
        },
      })
      expect(dtcg.easing.$type).toBe('cubicBezier')
      expect(dtcg.easing.standard.$value).toEqual([0.4, 0, 0.2, 1])
      expect(dtcg.easing.linear.$value).toEqual([0, 0, 1, 1])
    })

    it('drops non-bezier easings such as steps()', () => {
      const dtcg = convertTokensToDTCG({
        typography: {
          motion: {
            easings: { stepped: 'steps(4)', bezier: 'cubic-bezier(0,0,1,1)' },
          },
        },
      })
      expect(dtcg.easing.stepped).toBeUndefined()
      expect(dtcg.easing.bezier.$value).toEqual([0, 0, 1, 1])
    })

    it('extended typography/motion output still validates as DTCG v1', () => {
      const dtcg = convertTokensToDTCG({
        typography: {
          fontSizes: { base: '16px' },
          lineHeights: { tight: 1.2, loose: '24px' },
          motion: {
            durations: { fast: '150ms' },
            easings: { standard: 'cubic-bezier(0.4, 0, 0.2, 1)' },
          },
        },
      })
      const result = validateDTCG(dtcg)
      expect(result.hasErrors).toBe(false)
    })

    it('handles empty tokens gracefully', () => {
      const dtcg = convertTokensToDTCG({})
      expect(Object.keys(dtcg)).toHaveLength(0)
    })

    it('handles null/missing sections gracefully', () => {
      const dtcg = convertTokensToDTCG({ brand: 'test' })
      expect(Object.keys(dtcg)).toHaveLength(0)
    })

    it('serializeDTCG preserves $ keys first in output', () => {
      const dtcg = { spacing: { $type: 'dimension', 1: { $value: '4px' } } }
      const out = serializeDTCG(dtcg)
      // $type should appear before the numeric keys in the serialized output
      const typeIdx = out.indexOf('"$type"')
      const valueIdx = out.indexOf('"1"')
      expect(typeIdx).toBeLessThan(valueIdx)
    })
  })
})
