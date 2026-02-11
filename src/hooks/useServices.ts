import { useState, useEffect } from 'react';
import { Service, SAMPLE_SERVICES } from '@/lib/data';

const STORAGE_KEY = 'claw_alley_services';

export function useServices() {
  const [services, setServices] = useState<Service[]>([]);

  useEffect(() => {
    // Load services from localStorage, merge with samples
    const stored = localStorage.getItem(STORAGE_KEY);
    const userServices: Service[] = stored ? JSON.parse(stored) : [];
    setServices([...SAMPLE_SERVICES, ...userServices]);
  }, []);

  const addService = (service: Omit<Service, 'id'>) => {
    const newService: Service = {
      ...service,
      id: `user-${Date.now()}`,
    };
    
    const stored = localStorage.getItem(STORAGE_KEY);
    const userServices: Service[] = stored ? JSON.parse(stored) : [];
    const updatedUserServices = [...userServices, newService];
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedUserServices));
    setServices([...SAMPLE_SERVICES, ...updatedUserServices]);
    
    return newService;
  };

  const getStats = () => {
    const uniqueProviders = new Set(services.map(s => s.provider));
    const totalVolume = services.reduce((acc, s) => acc + s.price * Math.floor(Math.random() * 50 + 10), 0);
    
    return {
      agentCount: uniqueProviders.size,
      serviceCount: services.length,
      totalVolume: totalVolume.toFixed(2),
    };
  };

  return { services, addService, getStats };
}
