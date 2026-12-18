
const ROSTER = {
        atk: {
          name: 'Atacante', short: 'ATQ', color: '#ff5a47', eye: '#ffe3d8', atk: 2400,
          role: 'Alterna ataque e skill',
          s: [{ n: 'Corte triplo', cd: 2 }, { n: 'Meteoro', cd: 3.5 }, { n: 'Lâmina do Fim' }]
        },
        buf: {
          name: 'Buffer', short: 'BUF', color: '#ffc53d', eye: '#fff8db', atk: 600,
          role: 'Ataque, crítico e dano',
          s: [{ n: 'Fúria', fx: 'ATQ ×10', cd: 10 }, { n: 'Mira', fx: 'crít ×6', cd: 10 }, { n: 'Apoteose', fx: 'dano ×5' }]
        },
        deb: {
          name: 'Debuffer', short: 'DEB', color: '#a974ff', eye: '#f2e5ff', atk: 600,
          role: 'Quebra defesa e marca',
          s: [{ n: 'Quebra', fx: 'DEF −90%', cd: 10 }, { n: 'Marca', fx: 'dano ×5', cd: 10 }, { n: 'Colapso', fx: 'dano ×4' }]
        },
        kit: {
          name: 'Kitsu', short: 'KIT', color: '#2fd6b5', eye: '#eafffa', atk: 2500,
          role: 'Marinheira Reawake: DoT em bombas & Overbreak', kit: true,
          s: [
            { n: 'Âncora Bomba', fx: '15 DoT · 1%', cd: 3 },
            { n: 'Barril de Pólvora', fx: '15 DoT · 1%', cd: 5 },
            { n: 'Armada Detonante', fx: 'bombas ×600%' }
          ]
        },
        iri: {
          name: 'Íris', short: 'IRI', color: '#ff7ac3', eye: '#fff0f8', atk: 900,
          role: 'Suporte: DoT fora de campo e crítico',
          s: [{ n: 'Jardim', fx: 'DoT auto', cd: 10 }, { n: 'Olhar', fx: 'crít DoT', cd: 10 }, { n: 'Florescer', fx: 'DoT ×5' }]
        },
        nox: {
          name: 'Nox', short: 'NOX', color: '#4f8dff', eye: '#e5f0ff', atk: 900,
          role: 'Especial após 10 DoTs',
          s: [{ n: 'Corrosão', fx: 'DEF −90%', cd: 10 }, { n: 'Maldição', fx: 'DoT ×5', cd: 10 }, { n: 'Eclipse', fx: 'dano ×4' }]
        },
        zah: {
          name: 'Zahir', short: 'ZAH', color: '#e8a848', eye: '#fff4d6', atk: 2900,
          role: 'Chain Carry: Rifle de Areia & Overbreak', chain: true, zah: true,
          s: [
            { n: 'Rajada de Duna', fx: 'QS · 4 tiros', cd: 4.5, maxCharges: 3 },
            { n: 'Lança de Areia', fx: 'QS · AoE', cd: 5.5, maxCharges: 3 },
            { n: 'Calibre Zero', fx: 'Overbreak' }
          ]
        },
        lyr: {
          name: 'Lyra', short: 'LYR', color: '#38e8ff', eye: '#e0fbff', atk: 1000,
          role: 'Suporte Chain: Elo Forçado & Sinfonia 20s', chain: true, lyr: true,
          s: [
            { n: 'Pulso de Elo', fx: 'Crít+ATQ', cd: 5, maxCharges: 3 },
            { n: 'Fratura Ritmo', fx: 'DEF+Swap', cd: 5, maxCharges: 3 },
            { n: 'Sinfonia', fx: '20s Campo' }
          ]
        },
        kai: {
          name: 'Kairo', short: 'KAI', color: '#ff2a6d', eye: '#ffd6e4', atk: 2750,
          role: 'Sub-DPS Chain: Foice 3D & Overbreak', chain: true, kai: true,
          s: [
            { n: 'Ceifa Fantasma', fx: 'QS · 4x X', cd: 4.5, maxCharges: 3 },
            { n: 'Vórtice Lâmina', fx: 'QS · AoE', cd: 5.5, maxCharges: 3 },
            { n: 'Colheita Abismo', fx: 'Overbreak' }
          ]
        },
        sil: {
          name: 'Silver', short: 'SIL', color: '#cfd8ec', eye: '#ffd98a', atk: 2800,
          role: 'Atacante Reawake: Ruptura & crítico excedente', sil: true,
          s: [
            { n: 'Estocada', n2: 'Chuva de Lâminas', fx: 'Ruptura +50%', cd: 3 },
            { n: 'Duplo Corte', n2: 'Dança da Lâmina', fx: 'dano bruto', cd: 5 },
            { n: 'Reawake', fx: 'crít +600%' }
          ]
        },
        vel: {
          name: 'Vela', short: 'VEL', color: '#ffb86b', eye: '#fff1c9', atk: 1700,
          role: 'Suporte: brasas, tempo e aurora',
          s: [
            { n: 'Brasa Guia', fx: 'ATK ×8 · 15s', cd: 6 },
            { n: 'Maré do Tempo', fx: 'reseta o Silver', cd: 9 },
            { n: 'Aurora Total', fx: 'final ×5 · crít 100%' }
          ]
        },
        mir: {
          name: 'Mirage', short: 'MIR', color: '#ff9ad5', eye: '#ffffff', atk: 2300,
          role: 'Debuff/Sub-DPS: fissura, eco e prisma',
          s: [
            { n: 'Fissura', fx: 'Fissura + Marca', cd: 4 },
            { n: 'Eco Retardado', fx: 'Ruptura+Colapso · eco', cd: 7 },
            { n: 'Colapso Prisma', fx: 'cresce com debuffs' }
          ]
        },
        gol: {
          name: 'Golla', short: 'GOL', color: '#e63946', eye: '#fff4f4', atk: 1400,
          role: 'Suporte All-Round: debuffs, campo de Natal & presentes', gol: true,
          s: [
            { n: 'Enfeites de Natal', fx: 'debuffs · DoT 20s', cd: 10 },
            { n: 'Campo de Natal', fx: 'buffs · Overbreak', cd: 12 },
            { n: 'Torre de Presentes', fx: 'registra 20s' }
          ]
        }
      };

      const STARTERS = ['atk', 'buf', 'deb'];
      const CHAIN_IDS = ['zah', 'lyr', 'kai'];
      const isChain = id => !!ROSTER[id]?.chain;

      const BANNERS = {
        praga: {
          tab: 'Praga (DoT)', color: '#2fd6b5',
          title: 'Banner: Praga',
          desc: 'Time de DoT',
          pool: ['iri', 'nox']
        },
        corrente: {
          tab: 'Corrente (Chain)', color: '#38e8ff',
          title: 'Banner: Corrente',
          desc: 'Time de Chain / Quickswap',
          pool: ['zah', 'lyr', 'kai']
        },
        reawake: {
          tab: 'Reawake (Silver)', color: '#cfd8ec',
          title: 'Banner: Reawake',
          desc: 'Reawake · Ruptura, Crítico & Bombas',
          pool: ['sil', 'kit']
        },
        nicho: {
          tab: 'Nicho (Suporte/Debuff)', color: '#ffb86b',
          title: 'Banner: Nicho',
          desc: 'Suporte & Debuff/Sub-DPS',
          pool: ['vel', 'mir']
        },
        natal: {
          tab: 'Natal (Golla)', color: '#e63946',
          title: 'Banner: Natal',
          desc: 'Natal · Suporte All-Round, Debuffs & Presentes',
          pool: ['gol', 'iri']
        }
      };

