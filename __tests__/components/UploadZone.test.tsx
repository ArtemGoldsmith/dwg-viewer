import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { UploadZone } from '@/components/UploadZone'

const mockPush = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

global.fetch = jest.fn()

describe('UploadZone', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders upload instructions', () => {
    render(<UploadZone />)
    expect(screen.getByText(/drop your .dwg file here/i)).toBeInTheDocument()
  })

  it('renders a file input that accepts .dwg', () => {
    render(<UploadZone />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    expect(input).toBeInTheDocument()
    expect(input.accept).toBe('.dwg')
  })

  it('shows an error for non-.dwg files without calling fetch', () => {
    render(<UploadZone />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['content'], 'drawing.pdf', { type: 'application/pdf' })
    fireEvent.change(input, { target: { files: [file] } })
    expect(screen.getByText(/only .dwg files are supported/i)).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('calls fetch and navigates to /viewer on successful conversion', async () => {
    const mockData = { svg: '<svg/>', layers: ['WALLS'], filename: 'test.dwg' }
    ;(fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => mockData,
    })

    const setItemSpy = jest.spyOn(Storage.prototype, 'setItem')

    render(<UploadZone />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['dwg content'], 'test.dwg')
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/viewer'))
    expect(setItemSpy).toHaveBeenCalledWith(
      'dwg-viewer-data',
      JSON.stringify({ svg: '<svg/>', layers: ['WALLS'], filename: 'test.dwg' })
    )
  })

  it('shows API error message when conversion fails', async () => {
    ;(fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'dwg2svg not found' }),
    })

    render(<UploadZone />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['dwg content'], 'test.dwg')
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() =>
      expect(screen.getByText(/dwg2svg not found/i)).toBeInTheDocument()
    )
  })
})
