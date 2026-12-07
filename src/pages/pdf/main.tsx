import { createRoot } from 'react-dom/client'

import '@/app/styles/index.css'
import { PdfPage } from './ui/PdfPage'
import './ui/pdf.css'

document.documentElement.dataset.pdfReady = 'false'
createRoot(document.getElementById('root')!).render(<PdfPage />)
