import { useQuery } from '@tanstack/react-query'
import worldApi from '../../lib/worldApi'

export function useFreePlots() {
  const slots = useQuery({
    queryKey: ['world', 'free-slots'],
    queryFn: () => worldApi.getFreeSlots().then((r) => r.data),
    staleTime: 15_000,
    refetchInterval: 30_000,
    retry: false,
  })
  // A stale count after a failed refresh must not advertise availability.
  return { slots, remaining: slots.isSuccess ? slots.data.remaining : 0 }
}
