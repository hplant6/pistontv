// A Vulkan layer that hides one device feature, VK_KHR_internally_synchronized_queues, from mpv.
// gamescope's layer (the way to an HDR picture) looks its queues up with vkGetDeviceQueue, which
// returns nothing for queues made with that feature, and crashes. Everything else passes through.
#include <string.h>
#include <vulkan/vulkan.h>
#include <vulkan/vk_layer.h>

#define HIDDEN "VK_KHR_internally_synchronized_queues"
#define EXPORT __attribute__((visibility("default")))

// mpv makes one instance (and libplacebo may make a short-lived one before it): a few slots are plenty.
#define SLOTS 8
static struct { void *key; PFN_vkGetInstanceProcAddr gipa; VkInstance instance; } slots[SLOTS];
static void *key_of(void *handle) { return *(void **)handle; }
static int slot_of(void *handle) {
  for (int i = 0; i < SLOTS; i++) if (slots[i].key == key_of(handle)) return i;
  return -1;
}
static PFN_vkVoidFunction next(void *handle, const char *name) {
  int i = slot_of(handle);
  return i < 0 ? NULL : slots[i].gipa(slots[i].instance, name);
}

static VKAPI_ATTR VkResult VKAPI_CALL CreateInstance(const VkInstanceCreateInfo *info, const VkAllocationCallbacks *alloc, VkInstance *instance) {
  VkLayerInstanceCreateInfo *chain = (VkLayerInstanceCreateInfo *)info->pNext;
  while (chain && !(chain->sType == VK_STRUCTURE_TYPE_LOADER_INSTANCE_CREATE_INFO && chain->function == VK_LAYER_LINK_INFO)) chain = (VkLayerInstanceCreateInfo *)chain->pNext;
  if (!chain) return VK_ERROR_INITIALIZATION_FAILED;
  PFN_vkGetInstanceProcAddr gipa = chain->u.pLayerInfo->pfnNextGetInstanceProcAddr;
  chain->u.pLayerInfo = chain->u.pLayerInfo->pNext;
  VkResult result = ((PFN_vkCreateInstance)gipa(NULL, "vkCreateInstance"))(info, alloc, instance);
  if (result != VK_SUCCESS) return result;
  int i = slot_of(*instance);
  for (int j = 0; i < 0 && j < SLOTS; j++) if (!slots[j].key) i = j;
  if (i < 0) return VK_ERROR_INITIALIZATION_FAILED;
  slots[i].key = key_of(*instance);
  slots[i].gipa = gipa;
  slots[i].instance = *instance;
  return VK_SUCCESS;
}

static VKAPI_ATTR void VKAPI_CALL DestroyInstance(VkInstance instance, const VkAllocationCallbacks *alloc) {
  if (!instance) return;
  int i = slot_of(instance);
  PFN_vkDestroyInstance destroy = (PFN_vkDestroyInstance)next(instance, "vkDestroyInstance");
  if (i >= 0) memset(&slots[i], 0, sizeof slots[i]);
  if (destroy) destroy(instance, alloc);
}

static VKAPI_ATTR VkResult VKAPI_CALL EnumerateDeviceExtensionProperties(VkPhysicalDevice gpu, const char *layer, uint32_t *count, VkExtensionProperties *out) {
  PFN_vkEnumerateDeviceExtensionProperties real = (PFN_vkEnumerateDeviceExtensionProperties)next(gpu, "vkEnumerateDeviceExtensionProperties");
  if (!real) return VK_ERROR_INITIALIZATION_FAILED;
  VkResult result = real(gpu, layer, count, out);
  // Counting first: one too many is allowed, as the second call says how many there were.
  if (!out || result < 0) return result;
  uint32_t kept = 0;
  for (uint32_t i = 0; i < *count; i++) if (strcmp(out[i].extensionName, HIDDEN)) out[kept++] = out[i];
  *count = kept;
  return result;
}

static void hide(VkPhysicalDeviceFeatures2 *features) {
  for (VkBaseOutStructure *s = features->pNext; s; s = s->pNext)
    if (s->sType == VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_INTERNALLY_SYNCHRONIZED_QUEUES_FEATURES_KHR)
      ((VkPhysicalDeviceInternallySynchronizedQueuesFeaturesKHR *)s)->internallySynchronizedQueues = VK_FALSE;
}
static VKAPI_ATTR void VKAPI_CALL GetFeatures2(VkPhysicalDevice gpu, VkPhysicalDeviceFeatures2 *features) {
  PFN_vkGetPhysicalDeviceFeatures2 real = (PFN_vkGetPhysicalDeviceFeatures2)next(gpu, "vkGetPhysicalDeviceFeatures2");
  if (!real) real = (PFN_vkGetPhysicalDeviceFeatures2)next(gpu, "vkGetPhysicalDeviceFeatures2KHR");
  if (real) real(gpu, features);
  hide(features);
}

static VKAPI_ATTR PFN_vkVoidFunction VKAPI_CALL GetInstanceProcAddr(VkInstance instance, const char *name) {
#define MINE(vk, fn) if (!strcmp(name, vk)) return (PFN_vkVoidFunction)fn
  MINE("vkGetInstanceProcAddr", GetInstanceProcAddr);
  MINE("vkCreateInstance", CreateInstance);
  MINE("vkDestroyInstance", DestroyInstance);
  MINE("vkEnumerateDeviceExtensionProperties", EnumerateDeviceExtensionProperties);
  MINE("vkGetPhysicalDeviceFeatures2", GetFeatures2);
  MINE("vkGetPhysicalDeviceFeatures2KHR", GetFeatures2);
  return instance ? next(instance, name) : NULL;
}

// No vkGetDeviceProcAddr: with none the loader leaves this layer out of devices altogether.
EXPORT VKAPI_ATTR VkResult VKAPI_CALL vkNegotiateLoaderLayerInterfaceVersion(VkNegotiateLayerInterface *v) {
  if (v->loaderLayerInterfaceVersion > 2) v->loaderLayerInterfaceVersion = 2;
  v->pfnGetInstanceProcAddr = GetInstanceProcAddr;
  v->pfnGetDeviceProcAddr = NULL;
  v->pfnGetPhysicalDeviceProcAddr = NULL;
  return VK_SUCCESS;
}
