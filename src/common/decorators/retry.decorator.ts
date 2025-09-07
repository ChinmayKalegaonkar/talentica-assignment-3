export function Retry(attempts: number = 3, delay: number = 1000) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      let lastError;
      
      for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
          return await method.apply(this, args);
        } catch (error) {
          lastError = error;
          
          // Don't retry on validation errors or authorization errors
          if (error.status === 400 || error.status === 401 || error.status === 403) {
            throw error;
          }
          
          if (attempt < attempts) {
            console.log(`Attempt ${attempt} failed, retrying in ${delay * attempt}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay * attempt));
          }
        }
      }
      
      console.error(`All ${attempts} attempts failed`);
      throw lastError;
    };
  };
}

export function RetryOnFailure(
  maxRetries: number = 3,
  baseDelay: number = 1000,
  backoffMultiplier: number = 2
) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      let lastError;
      let delay = baseDelay;

      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          return await originalMethod.apply(this, args);
        } catch (error) {
          lastError = error;

          // Don't retry client errors (4xx)
          if (error.status >= 400 && error.status < 500) {
            throw error;
          }

          if (attempt === maxRetries) {
            break;
          }

          console.warn(`Attempt ${attempt + 1} failed: ${error.message}. Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          delay *= backoffMultiplier;
        }
      }

      throw lastError;
    };

    return descriptor;
  };
}