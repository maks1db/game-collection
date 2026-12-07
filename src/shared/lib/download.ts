export type CollectionView = 'grid' | 'compact' | 'table'

export function downloadCollectionPdf(view: CollectionView): void {
  const link = document.createElement('a')
  link.href = `./pdf/collection-${view}.pdf`
  link.download = `moya-kollektsiya-${view}.pdf`
  document.body.append(link)
  link.click()
  link.remove()
}
