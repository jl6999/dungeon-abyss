(function(RG) {
    // One-time voucher codes for premium Mythic item packages.
    // Used codes are tracked in localStorage under 'RG_USED_VOUCHERS'.
    // MSET = Full Mythic Armor Set | MWPN = Mythic Weapon
    RG.VoucherData = {
        codes: {
            // 30 Full Mythic Armor Set codes ($19.99)
            'MSET-A7K2-P9QR': { type: 'mythic_set' },
            'MSET-B3N5-X1WY': { type: 'mythic_set' },
            'MSET-C8M4-T6JV': { type: 'mythic_set' },
            'MSET-D2L9-R5HZ': { type: 'mythic_set' },
            'MSET-E6K7-S4GX': { type: 'mythic_set' },
            'MSET-F1N3-U8CV': { type: 'mythic_set' },
            'MSET-G5M8-V2KW': { type: 'mythic_set' },
            'MSET-H4L1-W7PT': { type: 'mythic_set' },
            'MSET-J9K6-Y3NQ': { type: 'mythic_set' },
            'MSET-K2N4-Z6MR': { type: 'mythic_set' },
            'MSET-L7M3-A1QS': { type: 'mythic_set' },
            'MSET-M5K9-B8VT': { type: 'mythic_set' },
            'MSET-N3L6-C4WX': { type: 'mythic_set' },
            'MSET-P8M2-D7ZY': { type: 'mythic_set' },
            'MSET-Q1K5-E3RV': { type: 'mythic_set' },
            'MSET-R6N7-F9SU': { type: 'mythic_set' },
            'MSET-S4M1-G2TW': { type: 'mythic_set' },
            'MSET-T9K3-H5XP': { type: 'mythic_set' },
            'MSET-U2N8-J7YQ': { type: 'mythic_set' },
            'MSET-V7L4-K1ZN': { type: 'mythic_set' },
            'MSET-W3K9-L6MR': { type: 'mythic_set' },
            'MSET-X8N2-M4PS': { type: 'mythic_set' },
            'MSET-Y5M6-N3VT': { type: 'mythic_set' },
            'MSET-Z1L7-P9WX': { type: 'mythic_set' },
            'MSET-A4K2-Q8ZY': { type: 'mythic_set' },
            'MSET-B9N5-R3SV': { type: 'mythic_set' },
            'MSET-C6M8-S7TU': { type: 'mythic_set' },
            'MSET-D3L1-T2XW': { type: 'mythic_set' },
            'MSET-E8K4-U5YP': { type: 'mythic_set' },
            'MSET-F2N9-V1ZQ': { type: 'mythic_set' },

            // 30 Mythic Weapon codes ($4.99)
            'MWPN-G7M3-W4RS': { type: 'mythic_weapon' },
            'MWPN-H1K8-X9VT': { type: 'mythic_weapon' },
            'MWPN-J5N2-Y6WU': { type: 'mythic_weapon' },
            'MWPN-K4L7-Z3XP': { type: 'mythic_weapon' },
            'MWPN-L9K1-A8YQ': { type: 'mythic_weapon' },
            'MWPN-M3N6-B2ZR': { type: 'mythic_weapon' },
            'MWPN-N8M4-C7SV': { type: 'mythic_weapon' },
            'MWPN-P2L9-D1TW': { type: 'mythic_weapon' },
            'MWPN-Q7K5-E6UX': { type: 'mythic_weapon' },
            'MWPN-R1N3-F4VY': { type: 'mythic_weapon' },
            'MWPN-S6M8-G9WZ': { type: 'mythic_weapon' },
            'MWPN-T4L2-H3XS': { type: 'mythic_weapon' },
            'MWPN-U9K7-J8YT': { type: 'mythic_weapon' },
            'MWPN-V3N1-K2ZU': { type: 'mythic_weapon' },
            'MWPN-W8M5-L7SV': { type: 'mythic_weapon' },
            'MWPN-X2L4-M1TW': { type: 'mythic_weapon' },
            'MWPN-Y7K9-N6XP': { type: 'mythic_weapon' },
            'MWPN-Z1N3-P4YQ': { type: 'mythic_weapon' },
            'MWPN-A5M8-Q9ZR': { type: 'mythic_weapon' },
            'MWPN-B4L2-R3SV': { type: 'mythic_weapon' },
            'MWPN-C9K6-S8TW': { type: 'mythic_weapon' },
            'MWPN-D3N1-T2UX': { type: 'mythic_weapon' },
            'MWPN-E8M5-U7VY': { type: 'mythic_weapon' },
            'MWPN-F2L9-V1WZ': { type: 'mythic_weapon' },
            'MWPN-G7K4-W6XS': { type: 'mythic_weapon' },
            'MWPN-H1N8-X4YT': { type: 'mythic_weapon' },
            'MWPN-J5M2-Y9ZU': { type: 'mythic_weapon' },
            'MWPN-K4L7-Z3SV': { type: 'mythic_weapon' },
            'MWPN-L9K1-A8TW': { type: 'mythic_weapon' },
            'MWPN-M3N6-B7UX': { type: 'mythic_weapon' }
        },

        // Redeem a code. Returns { success, type, msg }.
        redeem(code) {
            const USED_KEY  = 'RG_USED_VOUCHERS';
            const normalized = (code || '').trim().toUpperCase();
            const entry = this.codes[normalized];

            if (!entry) {
                return { success: false, msg: 'Invalid code. Please check and try again.' };
            }

            const usedList = JSON.parse(localStorage.getItem(USED_KEY) || '[]');
            if (usedList.includes(normalized)) {
                return { success: false, msg: 'This code has already been redeemed.' };
            }

            usedList.push(normalized);
            localStorage.setItem(USED_KEY, JSON.stringify(usedList));
            return { success: true, type: entry.type, msg: 'Code redeemed successfully!' };
        }
    };
})(window.RG);
