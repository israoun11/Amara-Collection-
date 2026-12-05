import { fireEvent, render, screen } from '@testing-library/react';
import { SafeImage } from '@/components/SafeImage';

describe('SafeImage', () => {
  it('renders a designed placeholder when no image is set', () => {
    const { container } = render(<SafeImage image={null} ratio="3/4" alt="x" />);
    expect(screen.getByTestId('image-placeholder')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect((container.firstChild as HTMLElement).style.aspectRatio).toBe('3/4');
  });

  it('falls back to the placeholder when the image fails to load', () => {
    const { container } = render(<SafeImage image={{ url: 'https://res.cloudinary.com/demo/image/upload/missing.jpg' }} ratio="1/1" alt="broken" />);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('src')).toContain('f_auto,q_auto');
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByTestId('image-placeholder')).toBeInTheDocument();
  });

  it('hides the placeholder once the image has loaded', () => {
    const { container } = render(<SafeImage image={{ url: 'https://example.com/a.jpg' }} alt="ok" />);
    fireEvent.load(container.querySelector('img')!);
    expect(screen.queryByTestId('image-placeholder')).toBeNull();
  });
});
