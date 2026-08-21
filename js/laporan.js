import { supabase } from './supabase-client.js';

const formatRupiah = (angka) => {
    return angka.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

document.addEventListener('DOMContentLoaded', async () => {
    const totalEl = document.getElementById('total-pengeluaran');
    const btnExport = document.getElementById('btn-export-excel');
    const filterWaktu = document.getElementById('filter-waktu');
    const filterDivisi = document.getElementById('filter-divisi');
    let rawDataLaporan = [];

    async function loadDivisiOptions() {
        const { data } = await supabase.from('profiles').select('divisi').neq('divisi', null);
        if (data) {
            const uniqueDivisi = [...new Set(data.map(d => d.divisi))];
            uniqueDivisi.forEach(div => {
                const opt = document.createElement('option');
                opt.value = div;
                opt.innerText = div;
                filterDivisi.appendChild(opt);
            });
        }
    }

    async function fetchLaporanData() {
        totalEl.innerHTML = `<i class="ph ph-spinner-gap ph-spin"></i>`;
        
        let query = supabase
            .from('purchase_requests')
            .select(`
                id, updated_at, qty, satuan, nama_barang_custom,
                items_master(nama_barang),
                purchase_details(harga_total_aktual, harga_satuan_aktual, nama_vendor_custom, qty_aktual),
                profiles!purchase_requests_kepala_divisi_id_fkey(divisi)
            `)
            .eq('status', 'Selesai')
            .order('updated_at', { ascending: true });

        const now = new Date();
        const selectedTime = filterWaktu.value;
        
        if (selectedTime === 'hari_ini') {
            const startOfDay = new Date(now.setHours(0,0,0,0)).toISOString();
            query = query.gte('updated_at', startOfDay);
        } else if (selectedTime === 'minggu_ini') {
            const firstDay = new Date(now.setDate(now.getDate() - now.getDay() + (now.getDay() === 0 ? -6 : 1))); 
            firstDay.setHours(0,0,0,0);
            query = query.gte('updated_at', firstDay.toISOString());
        } else if (selectedTime === 'bulan_ini') {
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
            query = query.gte('updated_at', startOfMonth);
        }

        const { data, error } = await query;
        if (error) { totalEl.innerHTML = `<span style="color:red;">Error</span>`; return; }

        const selectedDivisi = filterDivisi.value;
        rawDataLaporan = data;
        
        if (selectedDivisi !== 'semua') {
            rawDataLaporan = data.filter(item => item.profiles?.divisi === selectedDivisi);
        }

        let grandTotal = 0;
        rawDataLaporan.forEach(item => {
            if (item.purchase_details) {
                grandTotal += item.purchase_details.reduce((sum, d) => sum + (parseFloat(d.harga_total_aktual) || 0), 0);
            }
        });
        totalEl.innerHTML = `<span>Rp</span> ${formatRupiah(grandTotal)}`;
    }

    filterWaktu.addEventListener('change', fetchLaporanData);
    filterDivisi.addEventListener('change', fetchLaporanData);

    btnExport.addEventListener('click', async () => {
        if (!rawDataLaporan || rawDataLaporan.length === 0) {
            alert("Data kosong pada filter ini.");
            return;
        }

        const btnAsli = btnExport.innerHTML;
        btnExport.innerHTML = `<i class="ph ph-spinner-gap ph-spin"></i> Memproses Excel...`;
        btnExport.disabled = true;

        try {
            const wb = new ExcelJS.Workbook();
            wb.creator = 'Arasa Purchasing System';
            
            const baseDate = new Date();
            const monthsFull = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
            const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
            const tglGenerate = `${baseDate.getDate()} ${monthsFull[baseDate.getMonth()]} ${baseDate.getFullYear()}`;
            
            let teksPeriode = "";
            let filePeriode = "";
            const selectedTime = filterWaktu.value;

            if (selectedTime === 'hari_ini') {
                const d = baseDate.getDate(), mF = monthsFull[baseDate.getMonth()], mS = monthsShort[baseDate.getMonth()], y = baseDate.getFullYear();
                teksPeriode = `${d} ${mF} ${y}`;
                filePeriode = `${d}_${mS}_${y}`;
            } else if (selectedTime === 'minggu_ini') {
                const firstDay = new Date(baseDate);
                const dayOfWeek = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
                firstDay.setDate(firstDay.getDate() - dayOfWeek);
                const lastDay = new Date(firstDay);
                lastDay.setDate(firstDay.getDate() + 6);
                const d1 = firstDay.getDate(), m1F = monthsFull[firstDay.getMonth()], m1S = monthsShort[firstDay.getMonth()], y1 = firstDay.getFullYear();
                const d2 = lastDay.getDate(), m2F = monthsFull[lastDay.getMonth()], m2S = monthsShort[lastDay.getMonth()], y2 = lastDay.getFullYear();
                teksPeriode = `${d1} ${m1F} ${y1} - ${d2} ${m2F} ${y2}`;
                filePeriode = `${d1}_${m1S}_${y1}-${d2}_${m2S}_${y2}`;
            } else if (selectedTime === 'bulan_ini') {
                const mF = monthsFull[baseDate.getMonth()], y = baseDate.getFullYear();
                teksPeriode = `${mF} ${y}`;
                filePeriode = `${mF}_${y}`;
            } else {
                teksPeriode = "Semua Waktu";
                filePeriode = "Semua_Waktu";
            }

            function setupSheetHeader(ws, subTitle, maxColCount) {
                const row1 = ws.addRow(['REKAP BELANJA ARASA STORE']);
                row1.font = { name: 'Calibri', size: 16, bold: true };
                ws.mergeCells(1, 1, 1, maxColCount);
                ws.getCell(1, 1).alignment = { horizontal: 'center', vertical: 'middle' };
                const row2 = ws.addRow([subTitle]);
                row2.font = { name: 'Calibri', size: 14, bold: true };
                ws.mergeCells(2, 1, 2, maxColCount);
                ws.getCell(2, 1).alignment = { horizontal: 'center', vertical: 'middle' };
                ws.addRow(['tgl generate', tglGenerate]);
                const row4 = ws.addRow(['tanggal laporan', teksPeriode]);
                row4.getCell(maxColCount).value = 'Generate By : Arasa Purchasing System';
                row4.getCell(maxColCount).font = { name: 'Calibri', size: 11, italic: true };
                row4.getCell(maxColCount).alignment = { horizontal: 'right', vertical: 'middle' };
                ws.addRow([]);
            }

            const fontBold12 = { name: 'Calibri', size: 12, bold: true };
            const fillHeader = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0EBF5' } };

            const dataPerDivisi = rawDataLaporan.reduce((acc, item) => {
                const div = item.profiles?.divisi || "Unknown";
                if (!acc[div]) acc[div] = []; acc[div].push(item);
                return acc;
            }, {});

            const itemFreq = {}; const vendorFreq = {}; const itemPrices = {}; 

            rawDataLaporan.forEach(item => {
                const nama = item.nama_barang_custom || item.items_master?.nama_barang || "Item";
                const pd = item.purchase_details?.[0] || {};
                const vendor = pd.nama_vendor_custom || "-";
                const harga = parseFloat(pd.harga_satuan_aktual) || 0;
                const tgl = item.updated_at ? new Date(item.updated_at) : new Date();
                
                if (!itemFreq[nama]) itemFreq[nama] = 0; itemFreq[nama]++;
                if (vendor !== "-") { if (!vendorFreq[vendor]) vendorFreq[vendor] = 0; vendorFreq[vendor]++; }
                const itemSatuan = `${nama} (${item.satuan})`;
                if (!itemPrices[itemSatuan]) itemPrices[itemSatuan] = [];
                itemPrices[itemSatuan].push({ tgl, harga, namaAsli: nama });
            });

            const top10Items = Object.entries(itemFreq).sort((a, b) => b[1] - a[1]).slice(0, 10);
            const top10Vendors = Object.entries(vendorFreq).sort((a, b) => b[1] - a[1]).slice(0, 10);
            const priceChanges = [];

            for (const [namaSatuan, records] of Object.entries(itemPrices)) {
                if (records.length > 1) {
                    records.sort((a, b) => a.tgl - b.tgl); 
                    const hargaAwal = records[0].harga; const hargaAkhir = records[records.length - 1].harga;
                    const diff = hargaAkhir - hargaAwal;
                    if (diff !== 0) priceChanges.push({ nama: records[0].namaAsli, hargaAwal, hargaAkhir, diff });
                }
            }

            const priceIncreases = priceChanges.filter(p => p.diff > 0).sort((a,b) => b.diff - a.diff).slice(0, 10);
            const priceDecreases = priceChanges.filter(p => p.diff < 0).sort((a,b) => a.diff - b.diff).slice(0, 10);

            // SHEET 1
            const ws1 = wb.addWorksheet('Executive Summary');
            ws1.columns = [{ width: 25 }, { width: 20 }, { width: 20 }, { width: 5 }, { width: 35 }, { width: 15 }];
            setupSheetHeader(ws1, 'Executive Summary', 6);
            ws1.addRow(['DIVISI']).font = fontBold12;

            for (const [divisi, items] of Object.entries(dataPerDivisi)) {
                let totalRp = items.reduce((sum, i) => sum + (i.purchase_details?.reduce((s, d) => s + (parseFloat(d.harga_total_aktual) || 0), 0) || 0), 0);
                const divItemFreq = {};
                items.forEach(item => {
                    const nama = item.nama_barang_custom || item.items_master?.nama_barang || "Item";
                    if (!divItemFreq[nama]) divItemFreq[nama] = 0; divItemFreq[nama]++;
                });
                const top5Div = Object.entries(divItemFreq).sort((a, b) => b[1] - a[1]).slice(0, 5);
                
                const divHeaderRow = ws1.addRow([`DIVISI ${divisi.toUpperCase()}`]);
                divHeaderRow.font = fontBold12; divHeaderRow.fill = fillHeader;
                const subHeaderRow = ws1.addRow(['Total Order', items.length, '', 'Top 5 Most Buying Item', 'Jml Order']);
                subHeaderRow.font = fontBold12;
                
                for(let i=0; i<5; i++){
                    const itemName = top5Div[i] ? top5Div[i][0] : "-";
                    const itemQty = top5Div[i] ? top5Div[i][1] : "-";
                    const leftLabel = i === 0 ? 'Total Belanja' : '';
                    const leftValue = i === 0 ? totalRp : '';
                    const row = ws1.addRow([leftLabel, leftValue, '', i+1, itemName, itemQty]);
                    if (i===0) { row.getCell(2).numFmt = '"Rp"#,##0'; }
                }
                ws1.addRow([]);
            }

            ws1.addRow(['TOP 10 Most Buying Item']).font = fontBold12;
            for(let i = 0; i < 5; i++) { ws1.addRow([i+1, top10Items[i] ? top10Items[i][0] : "-", "", i+6, top10Items[i+5] ? top10Items[i+5][0] : "-"]); }
            ws1.addRow([]);

            const headInc = ws1.addRow(['TOP 10 items with significant price increases', '', '', 'Harga Awal', 'Harga Akhir']);
            headInc.font = fontBold12; headInc.fill = fillHeader;
            for(let i = 0; i < 10; i++) {
                const p = priceIncreases[i];
                const row = ws1.addRow([i+1, p ? p.nama : "-", "", p ? p.hargaAwal : "-", p ? p.hargaAkhir : "-"]);
                row.getCell(4).numFmt = '"Rp"#,##0'; row.getCell(5).numFmt = '"Rp"#,##0';
            }
            ws1.addRow([]);

            const headDec = ws1.addRow(['TOP 10 items with significant price Decreases', '', '', 'Harga Awal', 'Harga Akhir']);
            headDec.font = fontBold12; headDec.fill = fillHeader;
            for(let i = 0; i < 10; i++) {
                const p = priceDecreases[i];
                const row = ws1.addRow([i+1, p ? p.nama : "-", "", p ? p.hargaAwal : "-", p ? p.hargaAkhir : "-"]);
                row.getCell(4).numFmt = '"Rp"#,##0'; row.getCell(5).numFmt = '"Rp"#,##0';
            }
            ws1.addRow([]);

            ws1.addRow(['TOP 10 Vendor Most we Buys Item']).font = fontBold12;
            for(let i = 0; i < 5; i++) { ws1.addRow([i+1, top10Vendors[i] ? top10Vendors[i][0] : "-", "", i+6, top10Vendors[i+5] ? top10Vendors[i+5][0] : "-"]); }

            // SHEET 2
            const ws2 = wb.addWorksheet('Rincian Belanja');
            ws2.columns = [{ width: 5 }, { width: 15 }, { width: 20 }, { width: 30 }, { width: 10 }, { width: 10 }, { width: 15 }, { width: 15 }, { width: 25 }];
            setupSheetHeader(ws2, 'Rincian Belanja', 9);
            const headerRow2 = ws2.addRow(["NO", "Tanggal", "Divisi", "Nama Barang", "Qty", "Satuan", "Harga Satuan", "Harga Total", "Vendor"]);
            headerRow2.font = fontBold12; headerRow2.fill = fillHeader;
            
            rawDataLaporan.forEach((item, index) => {
                const pdTotal = item.purchase_details?.reduce((sum, d) => sum + (parseFloat(d.harga_total_aktual) || 0), 0) || 0;
                const pdQty = item.purchase_details?.reduce((sum, d) => sum + (parseFloat(d.qty_aktual) || 0), 0) || item.qty;
                const pdSatuan = item.purchase_details?.[0]?.harga_satuan_aktual || 0;
                const pdVendor = item.purchase_details?.[0]?.nama_vendor_custom || "-";
                
                const tgl = item.updated_at ? item.updated_at.split('T')[0] : "-";
                const row = ws2.addRow([
                    index + 1, tgl, item.profiles?.divisi || "Unknown", item.nama_barang_custom || item.items_master?.nama_barang || "Item",
                    pdQty, item.satuan, pdSatuan, pdTotal, pdVendor
                ]);
                row.getCell(7).numFmt = '"Rp"#,##0'; row.getCell(8).numFmt = '"Rp"#,##0';
            });

            // SHEET 3
            const ws3 = wb.addWorksheet('Rekap Divisi');
            ws3.columns = [{ width: 5 }, { width: 15 }, { width: 30 }, { width: 10 }, { width: 15 }, { width: 25 }];
            setupSheetHeader(ws3, 'REKAP PER DIVISI', 6);
            
            for (const [divisi, items] of Object.entries(dataPerDivisi)) {
                let totalBelanja = items.reduce((sum, i) => sum + (i.purchase_details?.reduce((s, d) => s + (parseFloat(d.harga_total_aktual) || 0), 0) || 0), 0);
                const divHead = ws3.addRow([`DIVISI ${divisi.toUpperCase()} - [Total Belanja: Rp ${formatRupiah(totalBelanja)}]`]);
                divHead.font = fontBold12; divHead.fill = fillHeader;
                ws3.mergeCells(`A${divHead.number}:F${divHead.number}`);
                const colHead = ws3.addRow(["NO", "Tanggal", "Nama Item", "Satuan", "Total Harga", "Vendor"]);
                colHead.font = fontBold12;
                
                items.forEach((item, index) => {
                    const pdTotal = item.purchase_details?.reduce((sum, d) => sum + (parseFloat(d.harga_total_aktual) || 0), 0) || 0;
                    const pdVendor = item.purchase_details?.[0]?.nama_vendor_custom || "-";
                    const row = ws3.addRow([
                        index + 1, item.updated_at ? item.updated_at.split('T')[0] : "-",
                        item.nama_barang_custom || item.items_master?.nama_barang || "Item",
                        item.satuan, pdTotal, pdVendor
                    ]);
                    row.getCell(5).numFmt = '"Rp"#,##0';
                });
                ws3.addRow([]);
            }

            // SHEET 4
            const ws4 = wb.addWorksheet('Tren Harga');
            const colWidths = [{ width: 30 }];
            for(let i=0; i<31; i++) colWidths.push({ width: 12 });
            ws4.columns = colWidths;
            setupSheetHeader(ws4, 'REKAP TREND HARGA ITEM', 32);
            const days = Array.from({length: 31}, (_, i) => i + 1);
            const headTren = ws4.addRow(["Nama Item / Tanggal", ...days]);
            headTren.font = fontBold12; headTren.fill = fillHeader;
            
            for (const [namaSatuan, records] of Object.entries(itemPrices)) {
                const rowData = new Array(32).fill("-");
                rowData[0] = namaSatuan;
                records.forEach(rec => {
                    const day = rec.tgl.getDate();
                    rowData[day] = rec.harga;
                });
                const r = ws4.addRow(rowData);
                for(let i=2; i<=32; i++) {
                    if(r.getCell(i).value !== "-") r.getCell(i).numFmt = '"Rp"#,##0';
                }
            }

            const buffer = await wb.xlsx.writeBuffer();
            saveAs(new Blob([buffer]), `LAPORAN_APS_${filePeriode}.xlsx`);

        } catch (err) {
            console.error(err);
            alert("Terjadi kesalahan saat generate Excel: " + err.message);
        } finally {
            btnExport.innerHTML = `<i class="ph ph-file-xls" style="font-size: 1.2rem;"></i> Download Laporan Excel`;
            btnExport.disabled = false;
        }
    });

    loadDivisiOptions().then(() => fetchLaporanData());
});