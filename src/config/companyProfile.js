import path from 'node:path';
import { ROOT_DIR } from '../db/database.js';

/**
 * Official Company Profile Data sourced from:
 * - public/COMPANY_PROFILE_AKAPRO.docx
 * - https://www.akapro.id
 */
export const COMPANY_PROFILE = {
  name: 'PT. Akademi Profesional Indonesia',
  shortName: 'AKAPRO',
  brandEcosystem: 'PINTARKITA',
  website: 'https://www.akapro.id',
  websiteDisplay: 'www.akapro.id',
  articleSectionUrl: 'https://www.akapro.id/#artikel',
  logoPath: path.join(ROOT_DIR, 'public', 'Logo PT Akademi Profesional Indonesia.jpeg'),
  logoPublicUrl: '/Logo%20PT%20Akademi%20Profesional%20Indonesia.jpeg',
  cta: {
    picName: 'Mukhsin Hadi',
    picTitle: 'Direktur PT. Akademi Profesional Indonesia',
    whatsappDisplay: '085726112001',
    whatsappInternational: '6285726112001',
    whatsappUrl: 'https://wa.me/6285726112001?text=Halo%20Mukhsin%20Hadi%20(PT.%20Akademi%20Profesional%20Indonesia),%20saya%20ingin%20berkonsultasi%20mengenai%20solusi%20manajemen%20rumah%20sakit%20dan%20aplikasi%20PINTARKITA.',
    defaultCtaText: 'Konsultasi Gratis bersama Mukhsin Hadi (WA: 085726112001) | www.akapro.id',
  },
  address: 'Perum Saphire Townhouse Blok C-3, Jl. Truntum, Kel. Krapyak, Kec. Pekalongan Utara, Kota Pekalongan, Jawa Tengah 51147',
  legal: {
    skKemenkumham: 'AHU-041019.AH.01.30. Tahun 2025',
    nib: '0308250032922',
    npwp: '33.750.330.1-185.000',
  },
  slogan: 'Profesional dalam kompetensi, terukur dalam proses, transparan dalam tata kelola, berkelanjutan dalam kemitraan.',
  products: {
    unit_cost: {
      code: 'PINTAR UC',
      fullName: 'PINTAR UC — Sistem Manajemen Unit Cost Terintegrasi Clinical Pathway',
      haki: 'HAKI No. 000831709',
      tagline: 'Aplikasi Penyusunan Unit Cost Berbasis ABC Modifikasi Terintegrasi Clinical Pathway',
      colorPrimary: '#0B3B8C',
      colorAccent: '#F59E0B',
      colorSolution: '#10B981',
      painPoints: [
        { title: 'BIAYA TIDAK TERIDENTIFIKASI', desc: 'Biaya lab, farmasi, IGD & rawat inap tercampur aduk, tidak tahu mana boros & efisien!' },
        { title: 'KELIHATAN SURPLUS, ASLINYA DEFISIT!', desc: 'Tanpa unit cost akurat, laba di atas kertas padahal rugi di balik angka!' },
        { title: 'UTANG NUMPUK, CASHFLOW TERSENDAT!', desc: 'Utang obat, alkes & vendor menumpuk, saldo menipis, layanan terancam!' },
        { title: 'DEFISIT BERLARUT, SULIT REBOUND!', desc: 'Semakin lama dibiarkan, beban kian berat, pemulihan butuh biaya & waktu besar!' },
      ],
      facts: [
        'Tarif JKN berbasis iDRG semakin kompetitif & menuntut kendali biaya presisi',
        'Kebijakan baru BPJS Kesehatan & Kemenkes (KRIS) wajib dipenuhi RS',
        'Penetapan tarif BLUD/RS Swasta harus rasional, transparan & akuntabel',
        'Integrasi Unit Cost & Clinical Pathway menjaga mutu tanpa membebani cashflow',
      ],
      features: [
        'Hitung Unit Cost Akurat (ABC)',
        'Integrasi Clinical Pathway',
        'Analisis Biaya & Tarif iDRG',
        'Dashboard Real-Time',
        'Kendali Anggaran BHP',
      ],
    },
    remunerasi: {
      code: 'PINTAR JP',
      fullName: 'PINTAR JP — Sistem Distribusi Insentif Jasa Pelayanan Berbasis KPI',
      haki: 'HAKI No. 001299375',
      tagline: 'Sistem Pembagian Jasa Pelayanan Rumah Sakit yang Cerdas, Adil, Transparan & Akuntabel',
      colorPrimary: '#0F2C59',
      colorAccent: '#EF4444',
      colorSolution: '#0EA5E9',
      painPoints: [
        { title: 'PERANG EGO ANTAR PROFESI', desc: 'Dokter, perawat, farmasi, lab & admin saling merasa kurang dihargai saat pembagian tidak jelas!' },
        { title: 'MASIH MANUAL EXCEL RAWAN ERROR', desc: 'Versi file simpang siur, perhitungan tidak konsisten, audit bikin manajemen deg-degan!' },
        { title: 'KECEMBURUAN & MOTIVASI TURUN', desc: 'Tanpa bobot KPI yang objektif, semangat kerja merosot dan mutu layanan pasien ikut terdampak!' },
        { title: 'RISIKO TEMUAN AUDIT & PAJAK', desc: 'Distribusi tanpa jejak digital & perhitungan PPh 21 yang rapi berisiko jadi temuan BPKP/Inspektorat!' },
      ],
      facts: [
        'Sistem remunerasi berbasis KPI (P1 Kinerja Utama, P2 Tambahan, P3 Perilaku) hilangkan konflik internal',
        'Transparansi perhitungan jasa pelayanan meningkatkan loyalitas dokter & nakes',
        'Terekam otomatis secara digital sehingga siap audit kapan saja (BPK/BPKP/SPI)',
        'Terintegrasi dengan regulasi BLUD Kemendagri & kepatuhan PPh 21 Kemenkeu',
      ],
      features: [
        'Berbasis KPI (P1, P2, P3)',
        'Transparan & Adil',
        'Siap Audit Digital',
        'Cepat Tanpa Manual Excel',
        'Semua Happy, Pasien Puas',
      ],
    },
    manajemen_risiko: {
      code: 'PINTAR MR',
      fullName: 'PINTAR MR — Sistem Manajemen Risiko Terintegrasi Renstra Rumah Sakit',
      haki: 'HAKI No. 001299405',
      tagline: 'Kelola Risiko Klinis & Non-Klinis Secara Real-Time dengan Heatmap & Mitigasi Terukur',
      colorPrimary: '#1E293B',
      colorAccent: '#DC2626',
      colorSolution: '#2563EB',
      painPoints: [
        { title: 'RISIKO KLINIS MENGANCAM PASIEN', desc: 'Medical error, HAIs & medication error tak terpetakan berisiko fatal bagi keselamatan pasien!' },
        { title: 'RISIKO KEUANGAN & CYBERSECURITY', desc: 'Cashflow terganggu, kebocoran data SIMRS & sengketa hukum mengintai tanpa mitigasi!' },
        { title: 'DOKUMEN RISIKO HANYA FORMALITAS', desc: 'Register risiko dibuat hanya jelang akreditasi, tidak dipantau harian oleh direksi!' },
        { title: 'MITIGASI TIDAK TERUKUR', desc: 'Tidak ada PIC jelas & heatmap risiko sehingga masalah yang sama terus berulang!' },
      ],
      facts: [
        'Standar Akreditasi RS (STARKES Kemenkes) mewajibkan Manajemen Risiko terintegrasi seluruh unit',
        'Risiko klinis & non-klinis harus dipetakan secara kuantitatif berbasis Heatmap Diagram',
        'Pengawasan SPI & BPKP menuntut bukti monitoring mitigasi risiko yang real-time',
        'Budaya sadar risiko melindungi reputasi, finansial, dan keselamatan pasien RS',
      ],
      features: [
        'Identifikasi & Register Risiko',
        'Heatmap Diagram Real-Time',
        'Mitigasi & PIC Terukur',
        'Cascading KPI Risiko',
        'Siap Akreditasi STARKES',
      ],
    },
    renstra: {
      code: 'PINTAR MR (Renstra)',
      fullName: 'PINTAR MR — Manajemen Rencana Strategis (Renstra) & Strategic Map RS',
      haki: 'HAKI No. 001299405',
      tagline: 'Integrasi Renstra 5 Tahunan BLUD, Matriks TOWS/SWOT, Strategic Map & KPI Unit',
      colorPrimary: '#0F172A',
      colorAccent: '#F97316',
      colorSolution: '#0284C7',
      painPoints: [
        { title: 'RENSTRA HANYA JADI PAJANGAN', desc: 'Dokumen tebal 5 tahunan tersimpan di lemari, tidak diturunkan ke target kerja unit!' },
        { title: 'TARGET TAK SELARAS RISIKO', desc: 'Program pengembangan layanan jalan tanpa peta risiko keuangan, SDM & regulasi!' },
        { title: 'EVALUASI KINERJA LAMBAT', desc: 'Direksi kesulitan memantau capaian indikator strategis & RBA BLUD secara berkala!' },
        { title: 'ANALISIS SWOT/TOWS SUBJEKTIF', desc: 'Keputusan investasi alat medis & layanan baru tidak ditopang data terintegrasi!' },
      ],
      facts: [
        'Permendagri 79/2018 menuntut RSUD BLUD memiliki Renstra & RBA yang akuntabel dan terukur',
        'Strategic Map & Cascading KPI menyelaraskan visi direksi hingga seluruh kepala instalasi',
        'Integrasi Renstra dengan Manajemen Risiko mencegah proyek strategis mangkrak',
        'Dashboard real-time memudahkan pelaporan kinerja ke Pemda, Dewas & Yayasan',
      ],
      features: [
        'Strategic Map Integrated',
        'Matriks TOWS / SWOT',
        'Cascading KPI Unit',
        'Selaras RBA & BLUD',
        'Monitoring Capaian Real-Time',
      ],
    },
    komplain: {
      code: 'PINTAR PUAS',
      fullName: 'PINTAR PUAS — Sistem Manajemen Komplain & Pengaduan Pasien Digital',
      haki: 'Ekosistem PINTARKITA',
      tagline: 'Tangani Komplain Pasien Cepat, Terukur & Tertracking Sebelum Viral di Media Sosial',
      colorPrimary: '#1E1B4B',
      colorAccent: '#E11D48',
      colorSolution: '#10B981',
      painPoints: [
        { title: 'KOMPLAIN VIRAL DI MEDSOS!', desc: 'Keluhan pasien yang lambat ditangani langsung menyebar & merusak reputasi RS seketika!' },
        { title: 'ADUAN HILANG TAK TERTRACKING', desc: 'Kotak saran manual & WA tersebar membuat keluhan tidak jelas siapa PIC penanganannya!' },
        { title: 'SLA PENANGANAN TIDAK TERUKUR', desc: 'Manajemen tidak tahu berapa lama komplain selesai dan unit mana paling sering dikeluhkan!' },
        { title: 'KEPERCAYAAN PASIEN MEROSOT', desc: 'Pasien kecewa pindah ke RS pesaing, BOR turun & pendapatan rumah sakit ikut tergerus!' },
      ],
      facts: [
        'Era keterbukaan informasi: 1 keluhan tak tertangani bisa viral dalam hitungan jam',
        'Sistem Ticket Tracking Digital memastikan setiap aduan punya SLA & PIC jelas',
        'Data komplain menjadi bahan emas perbaikan mutu layanan & standar akreditasi RS',
        'Respons cepat mengubah pasien kecewa menjadi promotor loyal rumah sakit',
      ],
      features: [
        'Digital Complaint Online',
        'Ticket Tracking System',
        'SLA & Escalation Alert',
        'Analitik Akar Masalah',
        'Laporan Otomatis PDF/Excel',
      ],
    },
    survei_kepuasan: {
      code: 'PINTAR PUAS (IKM/SKM)',
      fullName: 'PINTAR PUAS — Sistem Survei Kepuasan Masyarakat (IKM/SKM) Digital Real-Time',
      haki: 'Ekosistem PINTARKITA',
      tagline: 'Pengukuran Indeks Kepuasan Masyarakat & Pasien Secara Digital, Akurat & Otomatis',
      colorPrimary: '#064E3B',
      colorAccent: '#F59E0B',
      colorSolution: '#0EA5E9',
      painPoints: [
        { title: 'REKAP KUESIONER KERTAS LAMA', desc: 'Input manual ratusan lembar survei menyita waktu SDM dan rawan kesalahan rekap!' },
        { title: 'DATA IKM TIDAK REAL-TIME', desc: 'Skor kepuasan baru diketahui akhir semester, terlambat untuk memperbaiki layanan!' },
        { title: 'SULIT PETAKAN UNIT LEMAH', desc: 'Tidak terlihat jelas perbandingan skor IGD, Rawat Jalan, Farmasi & Rawat Inap!' },
        { title: 'LAPORAN SKM BELUM STANDAR', desc: 'Format laporan belum otomatis sesuai unsur penilaian PermenPAN-RB & akreditasi!' },
      ],
      facts: [
        'PermenPAN-RB & Akreditasi RS mewajibkan pengukuran SKM/IKM secara transparan & berkala',
        'Survei digital via QR Code di tiap poli meningkatkan partisipasi responden hingga 3x lipat',
        'Dashboard skor IKM per unit langsung menunjukkan prioritas peningkatan mutu layanan',
        'Ekspor otomatis laporan Excel & PDF siap saji untuk Dewas, Pemda & Akreditasi',
      ],
      features: [
        'Survei Digital via QR Code',
        'Skor IKM Real-Time',
        'Analitik Per Unit Layanan',
        'Sesuai Standar PermenPAN-RB',
        'Auto Report Excel & PDF',
      ],
    },
  },
};

/**
 * Bank Topik Viral & Hit Perumahsakitan Indonesia (100% On-Context PT. AKAPRO)
 */
export const VIRAL_HOSPITAL_TOPICS = [
  {
    pillar: 'unit_cost',
    pillarLabel: 'Manajemen Unit Cost (PINTAR UC)',
    badge: 'VIRAL • JKN & iDRG',
    topic: 'Tarif JKN Berbasis iDRG & KRIS 2026: Mengapa RS yang Terlihat Surplus di Laporan Justru Terancam Krisis Cashflow Tanpa Unit Cost Akurat?',
    cta: 'Hitung Unit Cost & Clinical Pathway RS Anda secara akurat dengan PINTAR UC! Konsultasi gratis bersama Mukhsin Hadi (WA: 085726112001) | www.akapro.id',
  },
  {
    pillar: 'unit_cost',
    pillarLabel: 'Manajemen Unit Cost (PINTAR UC)',
    badge: 'TRENDING • BLUD',
    topic: 'Stop Tebak-Tebakan Tarif Layanan RS! Strategi Integrasi Unit Cost ABC Modifikasi dan Clinical Pathway untuk Kendali Biaya BHP',
    cta: 'Jadwalkan demo aplikasi PINTAR UC sekarang! Hubungi Mukhsin Hadi (WA: 085726112001) | www.akapro.id',
  },
  {
    pillar: 'remunerasi',
    pillarLabel: 'Manajemen Remunerasi (PINTAR JP)',
    badge: 'VIRAL • JASPEL RS',
    topic: 'Pembagian Jasa Pelayanan Masih Manual Excel? Ini Alasan Rumah Sakit Sering Jadi Arena Konflik Internal & Solusi Remunerasi Berbasis KPI',
    cta: 'Rapikan & transparankan pembagian Jasa Pelayanan RS dengan PINTAR JP! Hubungi Mukhsin Hadi (WA: 085726112001) | www.akapro.id',
  },
  {
    pillar: 'remunerasi',
    pillarLabel: 'Manajemen Remunerasi (PINTAR JP)',
    badge: 'HOT • AUDIT & PPh 21',
    topic: 'Standar Baru Remunerasi Nakes BLUD: Menyelaraskan Insentif P1, P2, P3 dengan KPI, Transparansi Audit BPKP, dan Kepatuhan PPh 21',
    cta: 'Konsultasikan sistem remunerasi PINTAR JP bersama pakar AKAPRO — Mukhsin Hadi (WA: 085726112001) | www.akapro.id',
  },
  {
    pillar: 'manajemen_risiko',
    pillarLabel: 'Manajemen Risiko (PINTAR MR)',
    badge: 'VIRAL • STARKES',
    topic: 'Ancaman Risiko Klinis, Kebocoran Data SIMRS & Cashflow RS: Cara Membangun Sistem Manajemen Risiko Berbasis Heatmap Siap Akreditasi',
    cta: 'Digitalisasikan Register Risiko & Heatmap RS Anda dengan PINTAR MR! Hubungi Mukhsin Hadi (WA: 085726112001) | www.akapro.id',
  },
  {
    pillar: 'renstra',
    pillarLabel: 'Manajemen Renstra (PINTAR MR)',
    badge: 'TRENDING • RENSTRA BLUD',
    topic: 'Jangan Biarkan Renstra RS Hanya Jadi Dokumen Pajangan! Panduan Menyusun Renstra 5 Tahunan Terintegrasi Strategic Map, TOWS & Risiko',
    cta: 'Susun Renstra RS Berbasis Risiko & KPI bersama PT. Akademi Profesional Indonesia — Mukhsin Hadi (WA: 085726112001) | www.akapro.id',
  },
  {
    pillar: 'komplain',
    pillarLabel: 'Manajemen Komplain (PINTAR PUAS)',
    badge: 'VIRAL • REPUTASI RS',
    topic: 'Satu Keluhan Pasien Bisa Viral dalam Hitungan Jam! Strategi Manajemen Komplain Digital & Ticket Tracking untuk Selamatkan Reputasi RS',
    cta: 'Tangani komplain pasien cepat & terukur dengan PINTAR PUAS! Hubungi Mukhsin Hadi (WA: 085726112001) | www.akapro.id',
  },
  {
    pillar: 'survei_kepuasan',
    pillarLabel: 'Survei Kepuasan Masyarakat (PINTAR PUAS)',
    badge: 'HOT • IKM / SKM',
    topic: 'Tinggalkan Kuesioner Kertas! Revolusi Survei Kepuasan Masyarakat (IKM) Real-Time di Rumah Sakit untuk Dongkrak Mutu Layanan & BOR',
    cta: 'Ukur IKM & kepuasan pasien real-time dengan PINTAR PUAS! Hubungi Mukhsin Hadi (WA: 085726112001) | www.akapro.id',
  },
];

/**
 * Automatically detect the matching AKAPRO Hospital Management Pillar from any topic string.
 * Guarantees 100% on-context output aligned with PT. Akademi Profesional Indonesia.
 */
export function detectHospitalPillar(topic = '', explicitPillar = '') {
  if (explicitPillar && COMPANY_PROFILE.products[explicitPillar]) {
    return explicitPillar;
  }
  const t = String(topic || '').toLowerCase();
  if (t.includes('remunerasi') || t.includes('jaspel') || t.includes('jasa pelayanan') || t.includes('insentif') || t.includes('pintar jp')) {
    return 'remunerasi';
  }
  if (t.includes('renstra') || t.includes('rencana strategis') || t.includes('strategic map') || t.includes('swot') || t.includes('tows')) {
    return 'renstra';
  }
  if (t.includes('risiko') || t.includes('resiko') || t.includes('heatmap') || t.includes('mitigasi') || t.includes('starkes') || t.includes('pintar mr')) {
    return 'manajemen_risiko';
  }
  if (t.includes('komplain') || t.includes('pengaduan') || t.includes('keluhan') || t.includes('ticket')) {
    return 'komplain';
  }
  if (t.includes('survei') || t.includes('survey') || t.includes('kepuasan') || t.includes('ikm') || t.includes('skm') || t.includes('pintar puas')) {
    return 'survei_kepuasan';
  }
  // Default flagship pillar: Unit Cost (PINTAR UC)
  return 'unit_cost';
}

