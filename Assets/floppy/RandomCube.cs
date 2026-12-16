using UnityEngine;

// Ported from UnityScript (random-cube.js). Field names and types are unchanged
// so the values saved in level1.unity keep applying; the .meta GUID is also unchanged.
public class RandomCube : MonoBehaviour
{
    public Transform obstacleTemplate;
    public int minDistance = 20;
    public int maxDistance = 40;
    public int minHeight = 3;
    public int maxHeight = 20;
    public int levelWidth = 10;
    public int initialZ = 20;

    void Start()
    {
        int nextZ = initialZ;
        for (int i = 0; i < levelWidth; i++)
        {
            // Integer overload: max is exclusive, as it was in the original script.
            nextZ += Random.Range(minDistance, maxDistance);
            int nextHeight = Random.Range(minHeight, maxHeight);
            Instantiate(obstacleTemplate, new Vector3(0, nextHeight, nextZ), Quaternion.identity);
        }
    }
}
