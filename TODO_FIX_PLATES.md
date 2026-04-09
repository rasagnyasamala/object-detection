# Duplicate Plates Fix Plan - In Progress

**Issue**: Multiple OCR variants (HZOEE7602, HKZOEE7602) shown for single plate due low conf overlapping regions.

**Steps**:
### 1. Backend Edits (app.py)
- [x] Raise OCR conf: 0.15 → 0.35 (region & license_plate)
- [x] Stricter validate_indian_plate: regex ^[A-Z]{2}[0-9]{2}[A-Z]{0,2}[0-9]{4}$ + len>=6
- [x] PlateTracker min_avg_confidence=0.35
- [ ] Add plate dedup: similarity (Levenshtein <2), pick highest conf

### 2. Test
- [ ] Restart backend
- [ ] Upload car_1111.jpg → single plate HZOEE7602
- [ ] UI: 1 plate shown

**Next**: Edit app.py
