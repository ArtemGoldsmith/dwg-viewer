import { render, screen, fireEvent } from '@testing-library/react'
import { LayerPanel } from '@/components/LayerPanel'

describe('LayerPanel', () => {
  const layers = ['WALLS', 'DOORS', 'WINDOWS']
  const onSelect = jest.fn()

  beforeEach(() => onSelect.mockClear())

  it('renders all layer names', () => {
    render(<LayerPanel layers={layers} activeLayer={null} onSelect={onSelect} />)
    expect(screen.getByText('WALLS')).toBeInTheDocument()
    expect(screen.getByText('DOORS')).toBeInTheDocument()
    expect(screen.getByText('WINDOWS')).toBeInTheDocument()
  })

  it('shows layer count in header', () => {
    render(<LayerPanel layers={layers} activeLayer={null} onSelect={onSelect} />)
    expect(screen.getByText(/layers \(3\)/i)).toBeInTheDocument()
  })

  it('calls onSelect with layer name when layer is clicked', () => {
    render(<LayerPanel layers={layers} activeLayer={null} onSelect={onSelect} />)
    fireEvent.click(screen.getByText('WALLS'))
    expect(onSelect).toHaveBeenCalledWith('WALLS')
  })

  it('marks the active layer item with data-active attribute', () => {
    render(<LayerPanel layers={layers} activeLayer="DOORS" onSelect={onSelect} />)
    const doorsItem = screen.getByTestId('layer-item-DOORS')
    expect(doorsItem).toHaveAttribute('data-active', 'true')
    expect(screen.getByTestId('layer-item-WALLS')).toHaveAttribute('data-active', 'false')
  })

  it('renders Show all layers button', () => {
    render(<LayerPanel layers={layers} activeLayer="WALLS" onSelect={onSelect} />)
    expect(screen.getByRole('button', { name: /show all layers/i })).toBeInTheDocument()
  })

  it('calls onSelect with null when Show all layers is clicked', () => {
    render(<LayerPanel layers={layers} activeLayer="WALLS" onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: /show all layers/i }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('shows "No layers detected" when layers array is empty', () => {
    render(<LayerPanel layers={[]} activeLayer={null} onSelect={onSelect} />)
    expect(screen.getByText(/no layers detected/i)).toBeInTheDocument()
  })
})
