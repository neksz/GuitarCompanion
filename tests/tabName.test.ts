import { describe, expect, it } from 'vitest'
import { artistOf } from '../src/shared/library'
import { formatTabName, missingDisplayNames, titleOf } from '../src/shared/tabName'
import type { IGuitarTab, ITabAttributes } from '../src/shared/types'

const tab = (id: string, name: string, attributes: ITabAttributes = {}): IGuitarTab => ({
  id,
  name,
  size: 1,
  type: 'pdf',
  attributes
})

describe('formatted tab names', () => {
  it.each([
    // Already fine
    ['The Killers - Mr Brightside.pdf', 'The Killers - Mr Brightside'],
    ['Flower in a Hurricane - GTA VI.pdf', 'Flower in a Hurricane - GTA VI'],
    ['21 Guns.pdf', '21 Guns'],
    ['Song 2.pdf', 'Song 2'],
    ["It's Not Good-Bye.pdf", "It's Not Good-Bye"],
    ['Für Elise.pdf', 'Für Elise'],
    ['Undercover.pdf', 'Undercover'],
    ['While My Guitar Gently Weeps.pdf', 'While My Guitar Gently Weeps'],
    // Written as one word
    ['wayBackHome.pdf', 'Way Back Home'],
    ['jarofHearts.pdf', 'Jar of Hearts'],
    ['lovemelikeyoudo_iqbal.pdf', 'Love Me Like You Do (Iqbal)'],
    ["he'saPirate.pdf", "He's a Pirate"],
    ['cantHelpFallinginLove.pdf', "Can't Help Falling in Love"],
    ['7years_iqbal.pdf', '7 Years (Iqbal)'],
    ['celenganRindu.pdf', 'Celengan Rindu'],
    // The artist goes first
    ['bad_liar_-_imagine_dragons.pdf', 'Imagine Dragons - Bad Liar'],
    ['animals_-_maroon_5.pdf', 'Maroon 5 - Animals'],
    ['Dream-On-Aerosmith.pdf', 'Aerosmith - Dream On'],
    ['yellow_coldplay.pdf', 'Coldplay - Yellow'],
    ['TheBeatles-Blackbirdlive.pdf', 'The Beatles - Blackbird Live'],
    ['Stan - Eminem ft. Dido (Peter John Arrangement).pdf', 'Eminem ft. Dido - Stan (Peter John)'],
    // The arranger goes last
    ["Beggin' -  Josephine Alexandra.pdf", "Beggin' (Josephine Alexandra)"],
    ['jung_sungha_-_river_flows_in_you.pdf', 'River Flows in You (Sungha Jung)'],
    [
      'acdc-highway_to_hell_acoustic_fingerstyle_guitar_by_martin_rauhofer.pdf',
      'AC/DC - Highway to Hell (Martin Rauhofer)'
    ],
    [
      'lynyrd_skynyrd-sweet_home_alabama_guitar_cover_by_tommaso_lotti.pdf',
      'Lynyrd Skynyrd - Sweet Home Alabama (Tommaso Lotti)'
    ],
    ['train-drive_by_arr_by_gabriella_quevedo_1.pdf', 'Train - Drive By (Gabriella Quevedo)'],
    ['kids_-_mgmt__gareth_and_emmi_cover_.pdf', 'MGMT - Kids (Gareth and Emmi)'],
    // What doesn't belong in a name
    [
      'Nirvana – Smells Like Teen Spirit (music.kaminari.info).pdf',
      'Nirvana - Smells Like Teen Spirit'
    ],
    ['295170468-Peter-Gergely-Numb-Fingerstyle-Cover.pdf', 'Numb (Peter Gergely)'],
    ['demons_-__imagine_dragons_-_DropD.pdf', 'Imagine Dragons - Demons'],
    ['let_it_be_-_Standard.pdf', 'Let It Be'],
    ['stitches_-_shawn_mendez__1_.pdf', 'Shawn Mendes - Stitches'],
    ['christmas_medley_2015_-_part_1.pdf', 'Christmas Medley 2015 - Part 1'],
    ['Knockin_39_on_heaven_39_s_door_Eiro_Nareth.pdf', "Knockin' on Heaven's Door (Eiro Nareth)"],
    ['SLOW-DANCING-IN-THE-DARK.pdf', 'Slow Dancing in the Dark'],
    ['Still_D_R_E_Eiro_Nareth.pdf', 'Still D.R.E. (Eiro Nareth)']
  ])('%s', (file, name) => expect(formatTabName(file)).toBe(name))

  it('never leaves a tab without a name', () => {
    for (const name of ['.pdf', 'tab.pdf', '()_-.pdf', 'Fingerstyle.pdf', 'Iqbal.pdf', '']) {
      if (name) expect(formatTabName(name)).not.toBe('')
    }
  })

  it('prefers a chosen name', () => {
    expect(titleOf(tab('a', 'badGuy.pdf', { displayName: 'my song' }))).toBe('my song')
    expect(titleOf(tab('a', 'badGuy.pdf'))).toBe('Bad Guy')
  })

  it('makes the artist readable as well', () => {
    expect(artistOf(tab('a', 'get_lucky_-_daft_punk.pdf'))).toBe('Daft Punk')
    expect(artistOf(tab('a', "Beggin' -  Josephine Alexandra.pdf"))).toBe('')
  })
})

describe('missing display names', () => {
  it('leaves chosen names alone', () => {
    const names = missingDisplayNames([
      tab('a', 'badGuy.pdf', { displayName: 'my song' }),
      tab('b', 'badLiar.pdf')
    ])
    expect([...names]).toEqual([['b', 'Bad Liar']])
  })

  it('numbers tabs of the same type that would look the same', () => {
    const tabs = [
      tab('a', 'unravel.pdf', { displayName: 'Unravel' }),
      tab('b', 'Tab-Unravel.pdf'),
      tab('c', 'unravel-3.pdf'),
      tab('d', 'unravel.gp5')
    ]
    expect([...missingDisplayNames(tabs).values()]).toEqual([
      'Unravel (2)',
      'Unravel (3)',
      'Unravel'
    ])
  })

  it('has nothing left to do once the names are saved, even halfway', () => {
    const files = ['flyMetotheMoon.pdf', 'Fly-me-to-the-moon.pdf', 'Fly-Me-To-The-Moon.pdf']
    const tabs = files.map((name, i) => tab(String(i), name))
    const names = missingDisplayNames(tabs)
    tabs[0].attributes = { displayName: names.get('0') }
    expect(missingDisplayNames(tabs).get('2')).toBe(names.get('2'))
    for (const t of tabs) t.attributes = { displayName: names.get(t.id) }
    expect(missingDisplayNames(tabs).size).toBe(0)
  })
})
