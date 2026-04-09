# Training & Run Plan

**Status:** Approved by user

**Steps:**

## 1. Verify Environment
- Check Python, Ultralytics: `python -c "import ultralytics; print(ultralytics.__version__)"` ✓ 8.4.9
- GPU: `nvidia-smi` ✓ GTX 1650 CUDA 11.1 idle
- Backend ready: run_backend.bat uses & separator
- [x] 

## 2. Training
- [partial ▶️ Running] `python train_combined.py` - dataset ready, pseudo-labels ~50% done, GPU GTX 1650
- Monitor runs/train/license_plate_detection/
- [partial] 

## 3. Start Backend API
- `PowerShell cd backend; python app.py` ✓ localhost:5000 (models loaded)
- [x] 

## 4. Test Detection API
- `python test_plate_traffic.py`
- [ ] 

## 5. Start Frontend
- `PowerShell cd .. ; npm run dev` ✓ 
- Open http://localhost:5173 (Vite)
- [x] 

**Next step:** Training ~90% pseudo-labels. Backend/Frontend deps ready (torch/ultralytics installed). Run bat files via cmd /c. Test API after backend up.

